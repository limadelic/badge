require 'time'
require_relative 'folders/cukes'
require_relative 'folders/dirs'
require_relative 'cukes_report/scenario'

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
    features = gherkin.to_h { |d| [d['uri'], d.dig('feature', 'name')] }
    keywords = gherkin.reduce({}) { |acc, doc| keyword_map(doc, acc) }
    runs(messages).map do |pickle, test_case, attempt|
      record(pickle, test_case, attempt, features, keywords)
    end
  end

  def runs(messages)
    pickles = by_id(messages, 'pickle')
    cases = by_id(messages, 'testCase')
    attempts = messages.filter_map { |m| m['testStepFinished'] }.group_by { |f| f['testCaseStartedId'] }
    last_runs(messages).filter_map do |case_id, run_id|
      pickle = pickles[cases.dig(case_id, 'pickleId')]
      [pickle, cases[case_id], attempts.fetch(run_id, [])] if pickle
    end
  end

  def last_runs(messages)
    messages.filter_map { |m| m['testCaseStarted'] }.to_h { |s| [s['testCaseId'], s['id']] }
  end

  def by_id(messages, type)
    messages.filter_map { |m| m[type] }.to_h { |x| [x['id'], x] }
  end

  def record(pickle, test_case, attempt, features, keywords)
    uri = pickle['uri']
    {
      'uri' => uri,
      'dirs' => Folders::Dirs.of(uri.delete_prefix('features/')),
      'feature' => features[uri],
      'node' => Scenario.build(pickle, test_case, attempt, keywords)
    }
  end

  def keyword_map(node, acc)
    case node
    when Hash
      acc[node['id']] = node['keyword'].strip if node['keywordType']
      node.each_value { |v| keyword_map(v, acc) }
    when Array
      node.each { |v| keyword_map(v, acc) }
    end
    acc
  end

  def tree(records, depth = 0)
    folder_nodes(records, depth) + file_nodes(records, depth)
  end

  def folder_nodes(records, depth)
    records.select { |r| r['dirs'].size > depth }.group_by { |r| r['dirs'][depth] }.sort.map do |name, rs|
      group('folder', name, tree(rs, depth + 1), rs)
    end
  end

  def file_nodes(records, depth)
    records.select { |r| r['dirs'].size == depth }.group_by { |r| r['uri'] }.map do |_, rs|
      group('file', rs.first['feature'], rs.map { |r| r['node'] }, rs)
    end
  end

  def group(type, name, children, records)
    {
      'type' => type,
      'name' => name,
      'count' => records.size,
      'seconds' => records.sum { |r| r['node']['seconds'] }.round(6),
      'status' => Scenario.rollup(records.map { |r| r['node']['status'] }),
      'children' => children
    }
  end
end
