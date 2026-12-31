require_relative '../report_tree'

module CukesReport
  module Scenario
    FAILED = %w[failed undefined ambiguous skipped].freeze
    OUTPUT = /\AExpected:\n(.*?)^got:$\n?(.*?)\n?(?:^Diff:$\n(?=@@|[-+])|(?:^\S+:\d+:in [^\n]*['`]$\n?)+\s*\z|\z)/m
    GOT = /^got:$/

    module_function

    def build(pickle, test_case, attempt, index)
      outline = Outline.of(pickle, index)
      node = {
        'type' => 'scenario',
        'name' => pickle['name'],
        'status' => ReportTree.rollup(attempt.map { |f| category(status_of(f)) }),
        'seconds' => elapsed(attempt),
        'steps' => steps(pickle, test_case, attempt, index, outline.any?)
      }.merge(placed(pickle, index), source(pickle, index), outline)
      message = error(attempt)
      message ? node.merge('error' => message) : node
    end

    def placed(pickle, index)
      rule = pickle.fetch('astNodeIds', []).filter_map { |id| index[:rules][id] }.first
      present('rule' => rule, 'tags' => tag_names(pickle))
    end

    def source(pickle, index)
      gherkin = pickle.fetch('astNodeIds', []).filter_map { |id| index[:scenarios][id] }.first.to_h
      present(
        'keyword' => gherkin['keyword'],
        'description' => description(gherkin),
        'line' => gherkin.dig('location', 'line'),
        'own' => tag_names(gherkin)
      )
    end

    def description(node)
      text = node['description'].to_s.strip
      text unless text.empty?
    end

    def tag_names(node)
      node.fetch('tags', []).map { |t| t['name'] }
    end

    def present(hash)
      hash.reject { |_, v| [nil, []].include?(v) }
    end

    def steps(pickle, test_case, attempt, index, outlined)
      results = attempt.to_h { |f| [f['testStepId'], f['testStepResult']] }
      by_pickle = test_case.fetch('testSteps', []).to_h { |t| [t['pickleStepId'], results[t['id']]] }
      pickle.fetch('steps', []).map { |s| step(s, by_pickle[s['id']], index, outlined) }
    end

    def step(pickle_step, result, index, outlined)
      gherkin = index[:steps][pickle_step['astNodeIds'].first].to_h
      node = {
        'keyword' => gherkin['keyword']&.strip,
        'text' => pickle_step['text'],
        'status' => result&.dig('status')&.downcase
      }
      node.merge(extras(pickle_step, index), output(result), present('line' => gherkin.dig('location', 'line')),
                 outlined ? Outline.raw(pickle_step, gherkin) : {})
    end

    def output(result)
      return {} unless result&.dig('status').to_s.downcase == 'failed'

      text = result['exception'] ? result.dig('exception', 'message') : result['message']
      match = text&.match(OUTPUT)
      return {} unless match && text.scan(GOT).one?

      { 'expected' => match[1].delete_suffix("\n"), 'actual' => match[2].delete_suffix("\n") }
    end

    def extras(pickle_step, index)
      argument = pickle_step['argument']
      {
        'doc' => argument_doc(argument),
        'table' => argument_table(argument),
        'background' => (true if background?(pickle_step, index))
      }.compact
    end

    def background?(pickle_step, index)
      pickle_step.fetch('astNodeIds', []).any? { |id| index[:background].include?(id) }
    end

    def argument_table(argument)
      argument&.dig('dataTable', 'rows')&.map { |row| row['cells'].map { |c| c['value'] } }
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
