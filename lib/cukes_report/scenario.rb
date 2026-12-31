module CukesReport
  module Scenario
    FAILED = %w[failed undefined ambiguous skipped].freeze

    module_function

    def build(pickle, test_case, attempt, keywords)
      node = {
        'type' => 'scenario',
        'name' => pickle['name'],
        'status' => rollup(attempt.map { |f| category(status_of(f)) }),
        'seconds' => elapsed(attempt),
        'steps' => steps(pickle, test_case, attempt, keywords)
      }
      message = error(attempt)
      message ? node.merge('error' => message) : node
    end

    def steps(pickle, test_case, attempt, keywords)
      results = attempt.to_h { |f| [f['testStepId'], f['testStepResult']] }
      by_pickle = test_case.fetch('testSteps', []).to_h { |t| [t['pickleStepId'], results[t['id']]] }
      pickle.fetch('steps', []).map { |s| step(s, by_pickle[s['id']], keywords) }
    end

    def step(pickle_step, result, keywords)
      node = {
        'keyword' => keywords[pickle_step['astNodeIds'].first],
        'text' => pickle_step['text'],
        'status' => result&.dig('status')&.downcase
      }
      doc = argument_doc(pickle_step['argument'])
      doc ? node.merge('doc' => doc) : node
    end

    def argument_doc(argument)
      text = argument&.dig('docString', 'content')
      return text if text

      rows = argument&.dig('dataTable', 'rows')
      rows&.map { |row| "| #{row['cells'].map { |c| c['value'] }.join(' | ')} |" }&.join("\n")
    end

    def status_of(finished)
      finished.dig('testStepResult', 'status').to_s.downcase
    end

    def category(status)
      return 'failed' if FAILED.include?(status)
      return 'pending' if status == 'pending'

      'passed'
    end

    def rollup(statuses)
      return 'failed' if statuses.include?('failed')
      return 'pending' if statuses.include?('pending')

      'passed'
    end

    def error(attempt)
      attempt.reject { |f| status_of(f) == 'passed' }
             .filter_map { |f| f.dig('testStepResult', 'message') }
             .reject(&:empty?).first
    end

    def elapsed(attempt)
      attempt.sum(0.0) do |f|
        duration = f.dig('testStepResult', 'duration')
        duration ? duration['seconds'] + (duration['nanos'] / 1e9) : 0
      end.round(6)
    end
  end
end
