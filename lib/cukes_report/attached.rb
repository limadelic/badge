require_relative 'scenario'
require_relative 'fixture_attachment'
require_relative '../specs_report/leaf'

module CukesReport
  module Attached
    OUTPUT = /\AExpected:\n(.*?)^got:$\n?(.*?)\n?(?:^Diff:$\n(?=@@|[-+])|(?:^\S+:\d+:in [^\n]*['`]$\n?)+\s*\z|\z)/m
    GOT = /^got:$/

    module_function

    def group(messages)
      messages.filter_map { |m| m['attachment'] }.group_by { |a| a['testCaseStartedId'] }
    end

    def attempts(messages)
      messages.filter_map { |m| m['testStepFinished'] }.group_by { |f| f['testCaseStartedId'] }
    end

    def result(results, id)
      results.find { |f| f['testStepId'] == id }&.dig('testStepResult')
    end

    def node(list, step_id)
      mine = list.select { |a| a['testStepId'] == step_id && a['mediaType'] != FixtureAttachment::MEDIA }
      text, other = mine.partition { |a| a['mediaType'].to_s.start_with?('text/') }
      Scenario.present('output' => text_of(text), 'attached' => other.map { |a| a['mediaType'] })
    end

    def text_of(list)
      list.map { |a| decoded(a) }.join("\n") unless list.empty?
    end

    def decoded(attachment)
      body = attachment['body'].to_s
      body = body.unpack1('m') if attachment['contentEncoding'] == 'BASE64'
      SpecsReport::Leaf.plain(body.b.force_encoding('UTF-8').scrub)
    end

    def failure(result)
      return {} unless result&.dig('status').to_s.downcase == 'failed'

      text = result['exception'] ? result.dig('exception', 'message') : result['message']
      match = text&.match(OUTPUT)
      return {} unless match && text.scan(GOT).one?

      { 'expected' => match[1].delete_suffix("\n"), 'actual' => match[2].delete_suffix("\n") }
    end
  end
end
