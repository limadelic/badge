class Tries
  LIMIT = 180
  CLOCK = -> { Process.clock_gettime(Process::CLOCK_MONOTONIC) }

  def initialize(env, clock = CLOCK)
    @count = Integer(env.fetch('TRIES', 24))
    @gap = Float(env.fetch('GAP', 15))
    @clock = clock
    @started = clock.call
  end

  def settle
    reason = yield
    (@count - 1).times do
      break unless reason && @clock.call + @gap - @started < LIMIT

      Kernel.sleep @gap
      reason = yield
    end
    reason
  end
end
