require 'time'
require_relative 'folders/cukes'
require_relative 'folders/dirs'
require_relative 'report_tree'
require_relative 'cukes_report/scenario'
require_relative 'cukes_report/attached'
require_relative 'cukes_report/outline'
require_relative 'cukes_report/feature'

module CukesReport
  module_function

  def build(html, repo)
    messages = Folders::Cukes.messages(html)
    return unless messages

    records = records(messages)
    { 'repo' => repo, 'kind' => 'cukes' }.merge(totals(records), header(messages), 'tree' => tree(records))
  end

  def totals(records)
    counts = records.map { |r| r['node']['status'] }.tally
    {
      'total' => records.size,
      'passed' => counts.fetch('passed', 0),
      'failed' => counts.fetch('failed', 0),
      'pending' => counts.fetch('pending', 0)
    }
  end

  def header(messages)
    started = run_time(messages, 'testRunStarted')
    finished = run_time(messages, 'testRunFinished')
    seconds = (finished - started).round(3) if started && finished
    { 'date' => started&.utc&.iso8601, 'seconds' => seconds }
  end

  def run_time(messages, key)
    stamp = messages.find { |m| m[key] }&.dig(key, 'timestamp')
    Time.at(stamp['seconds'], stamp['nanos'], :nsec) if stamp
  end

  def records(messages)
    gherkin = messages.filter_map { |m| m['gherkinDocument'] }
    features = gherkin.to_h { |d| [d['uri'], d['feature']] }
    index = index(gherkin)
    runs(messages).map { |pickle, test_case, run| record(pickle, test_case, run, features, index) }
  end

  def index(gherkin)
    {
      steps: gherkin.reduce({}) { |acc, doc| step_map(doc, acc) },
      scenarios: gherkin.flat_map { |doc| scenarios(doc) }.to_h { |s| [s['id'], s] },
      rules: gherkin.reduce({}) { |acc, doc| acc.merge(rule_map(doc)) },
      background: gherkin.flat_map { |doc| background_ids(doc) }
    }
  end

  def runs(messages)
    pickles = by_id(messages, 'pickle')
    cases = by_id(messages, 'testCase')
    attempts = Attached.attempts(messages)
    attached = Attached.group(messages)
    last_runs(messages).filter_map do |case_id, run_id|
      pickle = pickles[cases.dig(case_id, 'pickleId')]
      run = { 'results' => attempts.fetch(run_id, []), 'attached' => attached.fetch(run_id, []) }
      [pickle, cases[case_id], run] if pickle
    end
  end

  def last_runs(messages)
    messages.filter_map { |m| m['testCaseStarted'] }.to_h { |s| [s['testCaseId'], s['id']] }
  end

  def by_id(messages, type)
    messages.filter_map { |m| m[type] }.to_h { |x| [x['id'], x] }
  end

  def record(pickle, test_case, run, features, index)
    uri = pickle['uri']
    feature = features[uri].to_h
    {
      'uri' => uri,
      'dirs' => Folders::Dirs.of(uri.delete_prefix('features/')),
      'feature' => feature['name'],
      'head' => Feature.head(feature, uri),
      'node' => Scenario.build(pickle, test_case, run, index)
    }
  end

  def step_map(node, acc)
    case node
    when Hash
      acc[node['id']] = node if node['keywordType']
      node.each_value { |v| step_map(v, acc) }
    when Array
      node.each { |v| step_map(v, acc) }
    end
    acc
  end

  def scenarios(doc)
    doc.dig('feature', 'children').to_a.flat_map do |child|
      block = child['rule'] ? child['rule'].fetch('children', []) : [child]
      block.filter_map { |c| c['scenario'] }
    end
  end

  def rule_map(doc)
    doc.dig('feature', 'children').to_a.flat_map do |child|
      rule = child['rule']
      rule ? rule.fetch('children', []).filter_map { |c| c['scenario'] && [c['scenario']['id'], rule['name']] } : []
    end.to_h
  end

  def background_ids(doc)
    blocks = doc.dig('feature', 'children').to_a.flat_map { |c| [c, *c.dig('rule', 'children').to_a] }
    blocks.filter_map { |b| b['background'] }.flat_map { |bg| bg['steps'].map { |s| s['id'] } }
  end

  def tree(records)
    ReportTree.tree(records) do |rs|
      first = rs.first
      ReportTree.group('file', first['feature'], rs.map { |r| r['node'] }).merge(first['head'])
    end
  end
end
