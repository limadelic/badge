require 'minitest/autorun'
require 'json'
require 'tmpdir'
require 'specs_report'

module SpecsMarkup
  LOGIN = './spec/login_spec.rb'.freeze
  GEM_LINE = "/gems/rspec-core/lib/x.rb:1:in `y'".freeze
  REPO_LINE = "./spec/login_spec.rb:3:in `block'".freeze

  def page(*groups)
    <<~HTML
      <html><body><div class="rspec-report">
      #{groups.join}</div></body></html>
    HTML
  end

  def finished(seconds)
    <<~HTML
      <script type="text/javascript">document.getElementById('duration').innerHTML = "Finished in <strong>#{format('%.5f', seconds)} seconds</strong>";</script>
    HTML
  end

  def group(id, margin, name, examples)
    <<~HTML
      <div id="div_group_#{id}" class="example_group passed">
        <dl style="margin-left: #{margin}px;">
        <dt id="example_group_#{id}" class="passed">#{name}</dt>
      #{examples.join}  </dl>
      </div>
    HTML
  end

  def passed(name)
    <<~HTML
      <dd class="example passed"><span class="passed_spec_name">#{name}</span><span class='duration'>0.5s</span></dd>
    HTML
  end

  def failed(name, message, backtrace)
    <<~HTML
      <dd class="example failed">
        <span class="failed_spec_name">#{name}</span>
        <span class="duration">0.5s</span>
        <div class="failure" id="failure_1">
          <div class="message"><pre>#{message}</pre></div>
          <div class="backtrace"><pre>#{backtrace}</pre></div>
        </div>
      </dd>
    HTML
  end

  def pending(name, reason)
    <<~HTML
      <dd class="example not_implemented">
        <span class="not_implemented_spec_name">#{name} (PENDING: #{reason})</span></dd>
    HTML
  end

  def example(file, line, description, status = 'passed', extra = {})
    { 'id' => "#{file}[1:#{line}]", 'description' => description, 'status' => status,
      'file_path' => file, 'line_number' => line, 'run_time' => 0.5 }.merge(extra)
  end

  def json(examples)
    counts = examples.map { |e| e['status'] }.tally
    summary = { 'example_count' => examples.size, 'failure_count' => counts.fetch('failed', 0),
                'pending_count' => counts.fetch('pending', 0), 'errors_outside_of_examples_count' => 0,
                'duration' => 1.5 }
    JSON.generate('examples' => examples, 'summary' => summary)
  end

  def shape(nodes)
    nodes.map do |n|
      label = "#{n['type']} #{n['name']}"
      n['children'] ? [label, *shape(n['children'])] : label
    end
  end

  def first_leaf(data)
    data['tree'][0]['children'][0]
  end
end

class SpecsReportTest < Minitest::Test
  include SpecsMarkup

  def test_passed_example_is_a_leaf_of_its_file
    data = SpecsReport.build(page(group(1, 0, 'Login', [passed('logs in')])), 'eli')
    assert_equal [['file Login', 'example logs in']], shape(data['tree'])
    assert_equal ['passed', 1, 0.5], data['tree'][0].values_at('status', 'count', 'seconds')
    assert_equal({ 'type' => 'example', 'name' => 'logs in', 'status' => 'passed', 'seconds' => 0.5 },
                 first_leaf(data))
  end

  def test_totals_come_from_the_json_summary
    html = page(group(1, 0, 'Login', [passed('a'), failed('b', 'boom', REPO_LINE), pending('c', 'later')]))
    examples = [example(LOGIN, 1, 'a'),
                example(LOGIN, 2, 'b', 'failed', 'exception' => { 'message' => 'boom', 'backtrace' => [REPO_LINE] }),
                example(LOGIN, 3, 'c', 'pending', 'pending_message' => 'later')]
    data = SpecsReport.build(html, 'eli', json(examples))
    assert_equal [3, 1, 1, 1, 1.5], data.values_at('total', 'passed', 'failed', 'pending', 'seconds')
    refute data.key?('date')
  end

  def test_failed_example_has_message_and_its_place_from_json
    html = page(group(1, 0, 'Login', [failed('b', 'boom', "#{GEM_LINE}\n#{REPO_LINE}")]))
    failure = { 'message' => 'boom', 'backtrace' => [GEM_LINE, REPO_LINE] }
    examples = [example(LOGIN, 2, 'b', 'failed', 'exception' => failure)]
    leaf = first_leaf(SpecsReport.build(html, 'eli', json(examples)))
    assert_equal ['failed', "boom\n# ./spec/login_spec.rb:3"], [leaf['status'], leaf['error']]
  end

  def test_failed_example_without_json_has_message_and_its_place
    html = page(group(1, 0, 'Login', [failed('b', 'boom', "#{GEM_LINE}\n#{REPO_LINE}")]))
    leaf = first_leaf(SpecsReport.build(html, 'eli'))
    assert_equal ['failed', "boom\n# ./spec/login_spec.rb:3"], [leaf['status'], leaf['error']]
  end

  def test_pending_has_its_reason_and_a_plain_name
    leaf = first_leaf(SpecsReport.build(page(group(1, 0, 'Login', [pending('logs', 'later')])), 'eli'))
    assert_equal({ 'type' => 'example', 'name' => 'logs', 'status' => 'pending', 'seconds' => 0.0, 'error' => 'later' },
                 leaf)
  end

  def test_nested_groups_nest_as_deep_as_they_are
    html = page(group(1, 0, 'Login', [passed('a')]),
                group(2, 15, 'with 2', [passed('b')]),
                group(3, 30, 'deep', [passed('c')]))
    data = SpecsReport.build(html, 'eli')
    assert_equal [['file Login', 'example a', ['group with 2', 'example b', ['group deep', 'example c']]]],
                 shape(data['tree'])
  end

  def test_folder_in_folder_from_the_json_paths
    html = page(group(1, 0, 'A', [passed('a')]), group(2, 0, 'B', [passed('b')]))
    examples = [example('./spec/checks/cli/a_spec.rb', 1, 'a'), example('./spec/checks/eli/b_spec.rb', 1, 'b')]
    data = SpecsReport.build(html, 'eli', json(examples))
    assert_equal [['folder checks', ['folder cli', ['file A', 'example a']], ['folder eli', ['file B', 'example b']]]],
                 shape(data['tree'])
  end

  def test_folders_and_file_have_their_path_from_the_root
    html = page(group(1, 0, 'A', [passed('a')]))
    data = SpecsReport.build(html, 'eli', json([example('./spec/checks/cli/a_spec.rb', 1, 'a')]))
    checks = data['tree'][0]
    cli = checks['children'][0]
    assert_equal ['spec/checks', 'spec/checks/cli', 'spec/checks/cli/a_spec.rb'],
                 [checks['path'], cli['path'], cli['children'][0]['path']]
  end

  def test_json_that_does_not_fit_is_the_html_alone
    html = page(group(1, 0, 'Login', [passed('a')]))
    data = SpecsReport.build(html, 'eli', json([example(LOGIN, 1, 'other')]))
    assert_equal [['file Login', 'example a']], shape(data['tree'])
  end

  def test_html_alone_counts_and_seconds
    html = page(group(1, 0, 'Login', [passed('a'), pending('c', 'later')])) + finished(1.5)
    data = SpecsReport.build(html, 'eli')
    assert_equal [2, 1, 0, 1, 1.5], data.values_at('total', 'passed', 'failed', 'pending', 'seconds')
    assert_equal 'pending', data['tree'][0]['status']
  end

  def test_no_rspec_page_is_nil
    assert_nil SpecsReport.build('<html><body></body></html>', 'eli')
  end

  def test_example_without_a_name_is_html_that_is_not_read
    nameless = '<dd class="example passed"><span class="duration">0.5s</span></dd>'
    assert_nil SpecsReport.build(page(group(1, 0, 'Login', [nameless])), 'eli')
  end

  def test_names_are_unescaped_once
    html = page(group(1, 0, 'a &lt; b', [passed('x &quot;y&quot; &amp;lt;')]))
    data = SpecsReport.build(html, 'eli')
    assert_equal ['a < b', 'x "y" &lt;'], [data['tree'][0]['name'], first_leaf(data)['name']]
  end

  def load_json(messages, count)
    JSON.generate('examples' => [], 'messages' => messages,
                  'summary' => { 'example_count' => 0, 'failure_count' => 0, 'pending_count' => 0,
                                 'errors_outside_of_examples_count' => count, 'duration' => 0.1 })
  end

  def test_load_error_is_a_failed_leaf_at_the_top_without_color_codes
    data = SpecsReport.build(page, 'eli', load_json(["\e[31mAn error occurred while loading x_spec.rb.\e[0m\n"], 1))
    leaf = { 'type' => 'example', 'name' => 'error outside of examples', 'status' => 'failed', 'seconds' => 0.0,
             'error' => 'An error occurred while loading x_spec.rb.' }
    assert_equal [leaf], data['tree']
    assert_equal [1, 1, 0], data.values_at('total', 'failed', 'passed')
  end

  def test_load_error_without_text_says_error_outside_of_examples
    data = SpecsReport.build(page, 'eli', load_json([], 2))
    texts = data['tree'].map { |leaf| leaf['error'] }
    assert_equal ['error outside of examples'] * 2, texts
    assert_equal 2, data['failed']
  end
end

class SpecsFailureTest < Minitest::Test
  include SpecsMarkup

  MESSAGE = "\n  expected: 2\n       got: 1\n\n  (compared using ==)".freeze

  def test_failed_example_has_expected_and_actual_from_its_message
    html = page(group(1, 0, 'Login', [failed('b', MESSAGE, REPO_LINE)]))
    examples = [example(LOGIN, 2, 'b', 'failed', 'exception' => { 'message' => MESSAGE, 'backtrace' => [REPO_LINE] })]
    leaf = first_leaf(SpecsReport.build(html, 'eli', json(examples)))
    assert_equal %w[2 1], [leaf['expected'], leaf['actual']]
  end

  def test_failed_example_with_only_a_message_has_no_expected_or_actual
    html = page(group(1, 0, 'Login', [failed('b', 'boom', REPO_LINE)]))
    leaf = first_leaf(SpecsReport.build(html, 'eli'))
    assert_equal [false, false], [leaf.key?('expected'), leaf.key?('actual')]
  end

  def test_expected_and_actual_run_over_lines
    message = "\n  expected: {\n    a: 1\n  }\n       got: {}\n\n  (compared using ==)"
    leaf = first_leaf(SpecsReport.build(page(group(1, 0, 'Login', [failed('b', message, REPO_LINE)])), 'eli'))
    assert_equal ["{\n    a: 1\n  }", '{}'], [leaf['expected'], leaf['actual']]
  end

  def test_actual_runs_over_an_empty_line_to_the_compared_line
    message = "\n  expected: 2\n       got: one\n\ntwo\n\n  (compared using ==)"
    leaf = first_leaf(SpecsReport.build(page(group(1, 0, 'Login', [failed('b', message, REPO_LINE)])), 'eli'))
    assert_equal "one\n\ntwo", leaf['actual']
  end

  def test_actual_ends_at_an_empty_line_without_compared_or_diff
    message = "expected: 1\n     got: 2\n\nThe user was not saved"
    leaf = first_leaf(SpecsReport.build(page(group(1, 0, 'Login', [failed('b', message, REPO_LINE)])), 'eli'))
    assert_equal %w[2 1], [leaf['actual'], leaf['expected']]
  end

  def test_first_actual_ends_before_a_second_expected
    message = "expected: 1\n     got: 2\n\nexpected: 3\n     got: 4\n\n  (compared using ==)"
    leaf = first_leaf(SpecsReport.build(page(group(1, 0, 'Login', [failed('b', message, REPO_LINE)])), 'eli'))
    assert_equal %w[2 1], [leaf['actual'], leaf['expected']]
  end

  def test_actual_runs_to_the_diff
    message = "expected: 1\n     got: 2\n  Diff:\n  @@ -1 +1 @@"
    leaf = first_leaf(SpecsReport.build(page(group(1, 0, 'Login', [failed('b', message, REPO_LINE)])), 'eli'))
    assert_equal %w[2 1], [leaf['actual'], leaf['expected']]
  end

  def test_actual_runs_to_the_end_of_the_message
    message = "expected: 1\n     got: 2"
    leaf = first_leaf(SpecsReport.build(page(group(1, 0, 'Login', [failed('b', message, REPO_LINE)])), 'eli'))
    assert_equal %w[2 1], [leaf['actual'], leaf['expected']]
  end

  def test_location_line_is_not_an_actual
    message = "expected: 1\n     got: 2"
    failure = { 'message' => message, 'backtrace' => [REPO_LINE] }
    examples = [example(LOGIN, 2, 'b', 'failed', 'exception' => failure)]
    html = page(group(1, 0, 'Login', [failed('b', message, REPO_LINE)]))
    leaf = first_leaf(SpecsReport.build(html, 'eli', json(examples)))
    assert_equal '2', leaf['actual']
  end

  def test_color_codes_are_gone_before_values_and_error_are_read
    message = "\e[31m  expected: 2\e[0m\n\e[32m       got: 1\e[0m\n\n\e[31m  (compared using ==)\e[0m"
    leaf = first_leaf(SpecsReport.build(page(group(1, 0, 'Login', [failed('b', message, REPO_LINE)])), 'eli'))
    assert_equal %w[2 1], [leaf['expected'], leaf['actual']]
    refute_match(/\e/, leaf['error'])
  end

  def test_expected_without_a_got_after_it_has_no_values
    html = page(group(1, 0, 'Login', [failed('b', "boom\nexpected: nothing to do with it", REPO_LINE)]))
    leaf = first_leaf(SpecsReport.build(html, 'eli'))
    assert_equal [false, false], [leaf.key?('expected'), leaf.key?('actual')]
  end
end

class SpecsSourceTest < Minitest::Test
  include SpecsMarkup

  SOURCE = './body_sample.txt'.freeze
  FIXTURES = File.expand_path('fixtures', __dir__)

  def sourced(html, examples)
    SpecsReport.build(html, 'eli', json(examples), FIXTURES)
  end

  def only_spec(data)
    SpecsReport.leaves(data['tree'][0]).first
  end

  def words(tokens)
    tokens.map(&:last).join
  end

  def test_spec_has_its_line_lines_and_group
    html = page(group(1, 0, 'Login', [passed('logs in')]))
    spec = only_spec(sourced(html, [example(SOURCE, 7, 'logs in')]))
    assert_equal [7, '4'], spec.values_at('line', 'group')
    assert_equal "it 'logs in' do\n  expect(user).to be_valid\nend", spec['lines'].map { |line| words(line) }.join("\n")
  end

  def file_groups
    html = page(group(1, 0, 'Login', [passed('logs in'), passed('logs again')]))
    data = sourced(html, [example(SOURCE, 7, 'logs in'), example(SOURCE, 7, 'logs again')])
    data['tree'][0]['children'][0]['groups']
  end

  def test_file_has_each_group_once_with_its_parent
    groups = file_groups
    assert_equal %w[1 4], groups.keys
    parents = groups.values.map { |g| g['parent'] }
    assert_equal [nil, '1'], parents
  end

  def test_group_has_its_open_and_its_setup
    groups = file_groups
    setup = groups['1']['setup'].map { |line, tokens| [line, words(tokens)] }
    assert_equal "context 'when signed in' do", words(groups['4']['open'])
    assert_equal [[2, 'let(:user) { build(:user) }']], setup
  end

  def test_spec_with_a_missing_source_has_no_lines
    html = page(group(1, 0, 'Login', [passed('logs in')]))
    data = sourced(html, [example('./missing_spec.rb', 7, 'logs in')])
    refute only_spec(data).key?('lines')
  end

  def test_spec_past_the_end_of_its_source_has_no_lines
    html = page(group(1, 0, 'Login', [passed('logs in')]))
    data = sourced(html, [example(SOURCE, 99, 'logs in')])
    refute only_spec(data).key?('lines')
  end

  def test_shared_example_has_no_lines
    html = page(group(1, 0, 'Login', [passed('renders')]))
    data = sourced(html, [example(SOURCE, 13, 'renders')])
    refute only_spec(data).key?('lines')
  end

  def test_spec_without_a_file_has_no_lines
    html = page(group(1, 0, 'Login', [passed('logs in')]))
    data = sourced(html, [example(nil, 7, 'logs in')])
    refute only_spec(data).key?('lines')
  end

  def test_spec_with_a_missing_source_has_its_line_from_json
    html = page(group(1, 0, 'Login', [passed('logs in')]))
    data = sourced(html, [example('./missing_spec.rb', 7, 'logs in')])
    assert_equal 7, only_spec(data)['line']
  end

  def test_spec_past_the_end_of_its_source_has_no_line
    html = page(group(1, 0, 'Login', [passed('logs in')]))
    data = sourced(html, [example(SOURCE, 99, 'logs in')])
    refute only_spec(data).key?('line')
  end

  def test_shared_example_from_another_file_has_its_own_path
    html = page(group(1, 0, 'Login', [passed('logs in'), passed('renders')]))
    data = sourced(html, [example(SOURCE, 7, 'logs in'), example('./shared_spec.rb', 3, 'renders')])
    paths = SpecsReport.leaves(data['tree'][0]).map { |leaf| leaf['path'] }
    assert_equal [nil, 'shared_spec.rb'], paths
  end

  def test_file_that_is_not_utf8_costs_only_its_own_lines
    Dir.mktmpdir do |root|
      bad, good = with_bad_file(root)
      refute bad.key?('lines')
      assert_equal "it 'b' do\n  1\nend", good['lines'].map { |line| words(line) }.join("\n")
    end
  end

  def with_bad_file(root)
    write_sources(root)
    html = page(group(1, 0, 'Bad', [passed('a')]), group(2, 0, 'Good', [passed('b')]))
    examples = [example('./bad_spec.rb', 1, 'a'), example('./good_spec.rb', 1, 'b')]
    SpecsReport.leaves(SpecsReport.build(html, 'eli', json(examples), root)['tree'][0])
  end

  def write_sources(root)
    File.binwrite(File.join(root, 'bad_spec.rb'), "it 'a' do\n  \xff\nend\n".b)
    File.write(File.join(root, 'good_spec.rb'), "it 'b' do\n  1\nend\n")
  end
end
