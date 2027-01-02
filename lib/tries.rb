class Tries
  LIMIT = 180
  CLOCK = -> { Process.clock_gettime(Process::CLOCK_MONOTONIC) }

  attr_reader :back

  def initialize(env, clock = CLOCK)
    @count = Integer(env.fetch('TRIES', 24))
    @gap = Float(env.fetch('GAP', 15))
    @clock = clock
    @started = clock.call
  end

  def settle
    @back = nil
    reason = yield
    missed = @clock.call if reason
    (@count - 1).times do
      break unless reason && @clock.call + @gap - @started < LIMIT

      Kernel.sleep @gap
      reason = yield
    end
    @back = @clock.call - missed if missed && reason.nil?
    reason
  end
end
