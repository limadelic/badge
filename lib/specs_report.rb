require 'cgi'
require 'json'
require_relative 'folders/specs'
require_relative 'report_tree'
require_relative 'specs_report/leaf'
require_relative 'specs_report/body'

module SpecsReport
  GROUP = %r{<div id="div_group_(\d+)"[^>]*>\s*<dl style="margin-left: (\d+)px;">\s*<dt[^>]*>([^<]*)</dt>}
  EXAMPLE = %r{<dd class="example (\w+)">(.*?)</dd>}m
  TOKEN = Regexp.union(GROUP, EXAMPLE)
  PAGE = /<div class="rspec-report">/
  FINISHED = %r{Finished in <strong>([\d.]+) seconds</strong>}

  module_function

  def build(html, repo, json = nil, root = Dir.pwd)
    tokens = html.scan(TOKEN)
    return unless html.match?(PAGE) && readable?(tokens)

    data = fitted(html, json)
    records = roots(tokens, data && data['examples'], Body.new(root)).map { |top| record(top, data) }
    errors = json ? Folders::Specs.errors(json) : []
    { 'repo' => repo, 'kind' => 'specs' }.merge(
      totals(records, html, data && data['summary'], errors.size), 'tree' => tree(records, errors)
    )
  end

  def tree(records, errors)
    errors.map { |text| outside(text) } + ReportTree.tree(records) { |rs| rs.first['node'] }
  end

  def outside(text)
    { 'type' => 'example', 'name' => Folders::Specs::OUTSIDE, 'status' => 'failed', 'seconds' => 0.0, 'error' => text }
  end

  def readable?(tokens)
    tokens.all? { |_, margin, _, _, body| margin || body.match?(Leaf::NAME) }
  end

  def record(top, data)
    { 'uri' => top[:id], 'dirs' => dirs(data, top[:id]), 'path' => top[:path], 'node' => file(top) }
  end

  def fitted(html, json)
    return unless json

    folders = Folders::Specs.folders(html, json)
    return unless folders

    { 'examples' => Folders::Specs.examples(json), 'summary' => JSON.parse(json)['summary'], 'folders' => folders }
  end

  def dirs(data, id)
    group = data && data['folders'][id]
    group ? group['dirs'][0...-1] : []
  end

  def roots(tokens, examples, bodies)
    stack = [{ margin: -1, items: [] }]
    tokens.each do |id, margin, name, status, body|
      margin ? push_group(stack, id, name, margin.to_i) : add_leaf(stack, status, body, examples&.shift, bodies)
    end
    stack.first[:items]
  end

  def push_group(stack, id, name, margin)
    group = { id: "div_group_#{id}", name: CGI.unescapeHTML(name), margin: margin, items: [] }
    stack.pop while stack.last[:margin] >= margin
    stack.last[:items] << group
    stack << group
  end

  def add_leaf(stack, status, body, example, bodies)
    return unless stack.size > 1

    stack[1][:path] ||= example&.dig('file_path')&.delete_prefix('./')
    node = Leaf.own_path(Leaf.leaf(status, body, example), example&.dig('file_path'), stack[1][:path])
    stack.last[:items] << spec(node, example, bodies, stack[1])
  end

  def spec(node, example, bodies, top)
    return node unless example

    file, line = example.values_at('file_path', 'line_number')
    return node.merge('line' => line) unless bodies.readable?(file)

    source = bodies.example(file, line)
    return node unless source

    (top[:groups] ||= {}).merge!(table(source['groups']))
    node.merge('line' => source['line'], 'lines' => source['lines'], 'group' => key(source['groups'].last&.dig('line')))
  end

  def table(chain)
    chain.to_h do |group|
      [key(group['line']), { 'parent' => key(group['parent']), 'line' => group['line'],
                             'open' => group['lines'].first, 'setup' => group['setup'] }]
    end
  end

  def key(line)
    line&.to_s
  end

  def file(root)
    children = root[:items].map { |item| node(item) }
    ReportTree.group('file', root[:name], children, root[:path]).merge('groups' => root[:groups] || {})
  end

  def node(item)
    return item unless item.key?(:items)

    ReportTree.group('group', item[:name], item[:items].map { |child| node(child) })
  end

  def totals(records, html, summary, errors)
    total, failed, pending, seconds = summary ? summary_counts(summary) : leaf_counts(records, html)
    total += errors
    failed += errors
    { 'total' => total, 'passed' => total - failed - pending, 'failed' => failed, 'pending' => pending,
      'seconds' => seconds }
  end

  def summary_counts(summary)
    [summary['example_count'], summary['failure_count'], summary['pending_count'], summary['duration']]
  end

  def leaf_counts(records, html)
    statuses = records.flat_map { |r| leaves(r['node']) }.map { |l| l['status'] }.tally
    [statuses.values.sum, statuses.fetch('failed', 0), statuses.fetch('pending', 0), html[FINISHED, 1]&.to_f]
  end

  def leaves(node)
    node.key?('children') ? node['children'].flat_map { |c| leaves(c) } : [node]
  end
end
