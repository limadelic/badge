require_relative '../report_tree'
require_relative 'links'
require_relative 'fixture_attachment'

module CukesReport
  module Scenario
    FAILED = %w[failed undefined ambiguous].freeze
    NOT_RUN = %w[pending skipped].freeze

    module_function

    def build(pickle, test_case, run, index)
      outline = Outline.of(pickle, index)
      results = run['results']
      {
        'type' => 'scenario',
        'name' => pickle['name'],
        'status' => ReportTree.rollup(results.map { |f| category(status_of(f)) }),
        'seconds' => elapsed(results),
        'steps' => steps(pickle, test_case, run, index, outline.any?)
      }.merge(placed(pickle, index), source(pickle, index), outline, Links.failure(results, index),
              FixtureAttachment.scenario(run, index, pickle))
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

    def steps(pickle, test_case, run, index, outlined)
      tests = test_case.fetch('testSteps', []).to_h { |t| [t['pickleStepId'], t] }
      pickle.fetch('steps', []).map { |s| step(s, tests.fetch(s['id'], {}), run, index, outlined) }
    end

    def step(pickle_step, test, run, index, outlined)
      gherkin = index[:steps][pickle_step['astNodeIds'].first].to_h
      result = Attached.result(run['results'], test['id'])
      head(gherkin, pickle_step, result).merge(
        Attached.failure(result), Attached.node(run['attached'], test['id'])
      ).merge(step_rest(pickle_step, gherkin, test, index, outlined))
    end

    def step_rest(pickle_step, gherkin, test, index, outlined)
      extras(pickle_step, index).merge(Links.step(gherkin, test, index),
                                       outlined ? Outline.raw(pickle_step, gherkin) : {})
    end

    def head(gherkin, pickle_step, result)
      {
        'keyword' => gherkin['keyword']&.strip,
        'text' => pickle_step['text'],
        'status' => result&.dig('status')&.downcase
      }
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
      return 'pending' if NOT_RUN.include?(status)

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
