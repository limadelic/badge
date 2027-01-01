module CssFlashes
  WINDOW = 1000
  LIMIT = 3
  SPAN = 2000
  OWN = 'own'.freeze

  class Timing
    attr_reader :duration, :count, :alternate, :steps, :hold

    def initialize(duration:, count:, alternate:, steps:, hold:)
      @duration = duration
      @count = count
      @alternate = alternate
      @steps = steps
      @hold = hold
    end
  end

  def self.rate(animations)
    horizon = animations.map(&:duration).max.to_f + SPAN
    flashes(animations.flat_map { |animation| animation.moments(horizon) }.uniq)
  end

  def self.flashes(times)
    sorted = times.sort
    most = sorted.each_index.map { |index| ends_before(sorted, index) - index }.max.to_i
    most / 2.0
  end

  def self.ends_before(sorted, index)
    sorted.bsearch_index { |time| time >= sorted[index] + WINDOW } || sorted.size
  end

  def self.over_limit?(flashes)
    flashes > LIMIT
  end

  class Animation
    attr_reader :name, :keyframes, :timing

    def initialize(name, keyframes, timing)
      @name = name
      @keyframes = keyframes
      @timing = timing
    end

    def duration
      timing.duration
    end

    def moments(horizon)
      cycles = [timing.count, (horizon / duration).ceil + 1].min
      runs = (0...cycles).flat_map { |cycle| cycle_moments(cycle) }
      (runs + edges).select { |time| time <= horizon }.map { |time| time.round(3) }
    end

    def cycle_moments(cycle)
      offsets = changes
      offsets = offsets.map { |offset| duration - offset } if timing.alternate && cycle.odd?
      offsets.map { |offset| (cycle * duration) + offset }
    end

    def changes
      tracks.flat_map(&:changes)
    end

    def edges
      return [] unless timing.count.finite?

      tracks.flat_map(&:edges)
    end

    def tracks
      properties.map { |property| Track.new(stops_for(property), timing) }
    end

    def properties
      keyframes.flat_map { |_, declarations| declarations.keys }.uniq
    end

    def stops_for(property)
      stops = declared_stops(property)
      stops = stops.reject { |percent, _| percent == 100 } if timing.hold
      stops = with_end(stops) unless timing.hold
      with_start(stops)
    end

    def declared_stops(property)
      keyframes.select { |_, declarations| declarations.key?(property) }
               .map { |percent, declarations| [percent, declarations[property]] }
               .sort_by(&:first)
    end

    def with_end(stops)
      stops.last&.first == 100 ? stops : stops + [[100, OWN]]
    end

    def with_start(stops)
      stops.first&.first&.zero? ? stops : [[0, OWN]] + stops
    end
  end

  class Track
    attr_reader :stops, :timing

    def initialize(stops, timing)
      @stops = stops
      @timing = timing
    end

    def changes
      moves = stops.each_cons(2).reject { |from, to| from[1] == to[1] }
      hits = moves.flat_map { |from, to| hits_between(from, to) }
      hits + wrap_hit
    end

    def edges
      [stops.first[1] == OWN ? nil : 0, stops.last[1] == OWN ? nil : timing.duration * timing.count].compact
    end

    def hits_between(from, to)
      (1..timing.steps).map { |step| point(from[0], to[0], step) * timing.duration / 100 }
    end

    def point(from_percent, to_percent, step)
      from_percent + ((to_percent - from_percent) * fraction(step))
    end

    def fraction(step)
      timing.steps == 1 && !timing.hold ? 0.5 : step.fdiv(timing.steps)
    end

    def wrap_hit
      repeats? && stops.first[1] != stops.last[1] ? [timing.duration] : []
    end

    def repeats?
      timing.count > 1 && !timing.alternate
    end
  end
end
