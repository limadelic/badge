require 'time'

module CukesReport
  module Header
    module_function

    def of(messages)
      started = run_time(messages, 'testRunStarted')
      finished = run_time(messages, 'testRunFinished')
      seconds = (finished - started).round(3) if started && finished
      { 'date' => started&.utc&.iso8601, 'seconds' => seconds }
    end

    def run_time(messages, key)
      stamp = messages.find { |m| m[key] }&.dig(key, 'timestamp')
      Time.at(stamp['seconds'], stamp['nanos'], :nsec) if stamp
    end
  end
end
