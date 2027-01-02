require 'json'
require_relative 'cukes_links_helpers'

module CukesAttachedHelpers
  MEDIA = 'application/vnd.cukes.fixtures+json'.freeze

  def scenario_with(name, map)
    attached_scenario(name, JSON.generate(map))
  end

  def attached_scenario(name, body)
    messages = scenario(CukesLinks::FEATURE, name, CukesMessages::STEP, [[0, 'PASSED']])
    messages << attachment("r#{name}0", 'h', MEDIA, body)
  end

  def tagged_scenario(name, *tags)
    messages = scenario(CukesLinks::FEATURE, name, CukesMessages::STEP, [[0, 'PASSED']])
    messages[1]['pickle']['tags'] = tags.map { |t| { 'name' => t } }
    messages
  end

  def attachment(run_id, step_id, media, body, encoding = 'IDENTITY')
    { 'attachment' => { 'testCaseStartedId' => run_id, 'testStepId' => step_id, 'mediaType' => media,
                        'body' => body, 'contentEncoding' => encoding } }
  end

  def joined(*parts)
    messages = parts.flatten
    docs = messages.filter_map { |m| m['gherkinDocument'] }
    docs.last['feature']['children'] = docs.flat_map { |d| d['feature']['children'] }
    messages
  end

  def feature_tags(messages, *names)
    messages = messages.flatten
    doc = messages.filter_map { |m| m['gherkinDocument'] }.last
    doc['feature']['tags'] = names.map { |n| { 'name' => n } }
    messages
  end

  def named(report, name)
    report.dig('tree', 0, 'children', 0, 'children').find { |s| s['name'] == name }
  end

  def feature_fixtures(report)
    report.dig('tree', 0, 'children', 0, 'fixtures')
  end
end
