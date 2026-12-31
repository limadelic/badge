require 'minitest/autorun'
require 'cukes_report'

module CukesMessages
  URI = 'features/cli/a.feature'.freeze
  STEP = [{ 'text' => 'a user' }].freeze

  def html(messages)
    json = JSON.generate(messages).gsub('<') { '\x3C' }
    "<html><body><script>window.CUCUMBER_MESSAGES = #{json};</script></body></html>\n"
  end

  def report(messages)
    CukesReport.build(html(messages.flatten), 'eli')
  end

  def leaf(report)
    report.dig('tree', 0, 'children', 0, 'children', 0)
  end

  def shape(nodes)
    nodes.map { |n| "#{n['type']} #{n['name']}" }
  end

  def clock(key, seconds)
    { key => { 'timestamp' => { 'seconds' => seconds, 'nanos' => 0 } } }
  end

  def feature(uri, steps)
    children = steps.map.with_index do |step, i|
      { 'id' => "g#{i}", 'keyword' => 'Given ', 'keywordType' => 'Context', 'text' => step['text'] }
    end
    scenario = { 'scenario' => { 'steps' => children } }
    { 'gherkinDocument' => { 'uri' => uri, 'feature' => { 'name' => 'Login', 'children' => [scenario] } } }
  end

  def pickle_steps(steps)
    steps.map.with_index { |step, i| step.merge('id' => "p#{i}", 'astNodeIds' => ["g#{i}"]) }
  end

  def case_steps(steps)
    [{ 'id' => 'h', 'hookId' => 'hook' }] + steps.each_index.map { |i| { 'id' => "t#{i}", 'pickleStepId' => "p#{i}" } }
  end

  def attempt(case_id, run_id, results)
    started = { 'testCaseStarted' => { 'id' => run_id, 'testCaseId' => case_id } }
    finished = results.map do |key, status, message|
      result = { 'status' => status, 'duration' => { 'seconds' => 1, 'nanos' => 500_000_000 } }
      result['message'] = message if message
      step_id = key == :hook ? 'h' : "t#{key}"
      { 'testStepFinished' => { 'testCaseStartedId' => run_id, 'testStepId' => step_id, 'testStepResult' => result } }
    end
    [started, finished]
  end

  def scenario(uri, name, steps, *attempts)
    [
      feature(uri, steps),
      { 'pickle' => { 'id' => "p#{name}", 'uri' => uri, 'name' => name, 'steps' => pickle_steps(steps) } },
      { 'testCase' => { 'id' => "c#{name}", 'pickleId' => "p#{name}", 'testSteps' => case_steps(steps) } },
      attempts.each_with_index.map { |results, n| attempt("c#{name}", "r#{name}#{n}", results) }
    ]
  end
end

class CukesReportTest < Minitest::Test
  include CukesMessages

  def test_passed_scenario_is_passed
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    assert_equal({ 'type' => 'scenario', 'name' => 'logs in', 'status' => 'passed', 'seconds' => 1.5,
                   'steps' => [{ 'keyword' => 'Given', 'text' => 'a user', 'status' => 'passed' }] },
                 leaf(report(messages)))
  end

  def test_failed_step_is_failed_with_its_message
    result = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', 'boom']])))
    assert_equal 'failed', result['status']
    assert_equal 'failed', result['steps'][0]['status']
    assert_equal 'boom', result['error']
  end

  def test_failed_then_passed_by_retry_is_passed_without_error
    messages = scenario(URI, 'logs in', STEP, [[0, 'FAILED', 'boom']], [[0, 'PASSED']])
    result = leaf(report(messages))
    assert_equal 'passed', result['status']
    refute result.key?('error')
  end

  def test_pending_is_pending_with_its_message
    result = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'PENDING', 'TODO']])))
    assert_equal 'pending', result['status']
    assert_equal 'TODO', result['error']
  end

  def test_pending_without_text_has_no_error
    refute leaf(report(scenario(URI, 'logs in', STEP, [[0, 'PENDING']]))).key?('error')
  end

  def test_undefined_is_failed
    assert_equal 'failed', leaf(report(scenario(URI, 'logs in', STEP, [[0, 'UNDEFINED']])))['status']
  end

  def test_failed_hook_is_the_error
    result = leaf(report(scenario(URI, 'logs in', STEP, [[:hook, 'FAILED', 'hook broke'], [0, 'SKIPPED']])))
    assert_equal 'failed', result['status']
    assert_equal 'hook broke', result['error']
  end

  def test_doc_string_is_the_doc
    step = { 'text' => 'a file', 'argument' => { 'docString' => { 'content' => 'foo: 1' } } }
    assert_equal 'foo: 1', leaf(report(scenario(URI, 'logs in', [step], [[0, 'PASSED']])))['steps'][0]['doc']
  end

  def test_data_table_is_its_rows
    rows = [%w[a b], %w[1 2]].map { |cells| { 'cells' => cells.map { |v| { 'value' => v } } } }
    step = { 'text' => 'a table', 'argument' => { 'dataTable' => { 'rows' => rows } } }
    doc = leaf(report(scenario(URI, 'logs in', [step], [[0, 'PASSED']])))['steps'][0]['doc']
    assert_equal "| a | b |\n| 1 | 2 |", doc
  end

  def test_step_without_argument_has_no_doc
    refute leaf(report(scenario(URI, 'logs in', STEP, [[0, 'PASSED']])))['steps'][0].key?('doc')
  end

  def test_data_table_is_its_cells
    rows = [%w[a b], %w[1 2]].map { |cells| { 'cells' => cells.map { |v| { 'value' => v } } } }
    step = { 'text' => 'a table', 'argument' => { 'dataTable' => { 'rows' => rows } } }
    table = leaf(report(scenario(URI, 'logs in', [step], [[0, 'PASSED']])))['steps'][0]['table']
    assert_equal [%w[a b], %w[1 2]], table
  end

  def test_scenario_under_a_rule_has_the_rule_name
    messages = ruled(scenario(URI, 'logs in', STEP, [[0, 'PASSED']]), 'logins work')
    assert_equal 'logins work', leaf(report(messages))['rule']
  end

  def test_scenario_outside_a_rule_has_no_rule
    refute leaf(report(scenario(URI, 'logs in', STEP, [[0, 'PASSED']]))).key?('rule')
  end

  def test_rule_without_a_name_has_an_empty_rule
    messages = ruled(scenario(URI, 'logs in', STEP, [[0, 'PASSED']]), '')
    assert_equal '', leaf(report(messages))['rule']
  end

  def test_scenario_tags_are_their_names_in_order
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages[1]['pickle']['tags'] = [{ 'name' => '@slow' }, { 'name' => '@smoke' }]
    assert_equal ['@slow', '@smoke'], leaf(report(messages))['tags']
  end

  def test_scenario_without_tags_has_no_tags
    refute leaf(report(scenario(URI, 'logs in', STEP, [[0, 'PASSED']]))).key?('tags')
  end

  def test_background_step_is_marked
    messages = with_background(scenario(URI, 'logs in', STEP, [[0, 'PASSED']]))
    assert_equal true, leaf(report(messages))['steps'][0]['background']
  end

  def ruled(messages, name)
    feature = messages.first['gherkinDocument']['feature']
    scenario_node = feature['children'].first['scenario'].merge('id' => 'sc')
    feature['children'] = [{ 'rule' => { 'name' => name, 'children' => [{ 'scenario' => scenario_node }] } }]
    messages[1]['pickle']['astNodeIds'] = ['sc']
    messages
  end

  def with_background(messages)
    feature = messages.first['gherkinDocument']['feature']
    step = { 'id' => 'b0', 'keyword' => 'Given ', 'keywordType' => 'Context', 'text' => 'a user' }
    feature['children'].unshift('background' => { 'steps' => [step] })
    messages[1]['pickle']['steps'][0]['astNodeIds'] = ['b0']
    messages
  end
end

class CukesReportKeysTest < Minitest::Test
  include CukesMessages

  def test_feature_has_its_keyword_tags_and_uri
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages.first['gherkinDocument']['feature'].merge!('keyword' => 'Feature', 'tags' => [{ 'name' => '@web' }])
    file = report(messages).dig('tree', 0, 'children', 0)
    assert_equal ['Feature', ['@web'], URI], file.values_at('keyword', 'tags', 'uri')
  end

  def test_feature_background_is_its_keyword_and_name
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    background = { 'keyword' => 'Background', 'name' => 'signed in' }
    messages.first['gherkinDocument']['feature']['children'].unshift('background' => background.merge('steps' => []))
    assert_equal background, report(messages).dig('tree', 0, 'children', 0)['background']
  end

  def background(name)
    { 'background' => { 'keyword' => 'Background', 'name' => name, 'steps' => [] } }
  end

  def rule(name, line, tags, *children)
    { 'rule' => { 'keyword' => 'Rule', 'name' => name, 'location' => { 'line' => line }, 'tags' => tags,
                  'children' => children } }
  end

  def ruled
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    children = messages.first['gherkinDocument']['feature']['children']
    children.unshift(background('signed in'))
    children.push(rule('logins work', 4, [{ 'name' => '@auth' }], background('a user')), rule('logouts work', 9, []))
    report(messages).dig('tree', 0, 'children', 0)
  end

  def test_feature_rules_are_in_file_order_with_their_tags_and_background
    assert_equal [{ 'keyword' => 'Rule', 'name' => 'logins work', 'line' => 4, 'tags' => ['@auth'],
                    'background' => { 'keyword' => 'Background', 'name' => 'a user' } },
                  { 'keyword' => 'Rule', 'name' => 'logouts work', 'line' => 9 }], ruled['rules']
  end

  def described_rule(description)
    node = rule('logins work', 4, [])
    node['rule']['description'] = description
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages.first['gherkinDocument']['feature']['children'] << node
    report(messages).dig('tree', 0, 'children', 0)['rules'][0]
  end

  def test_rule_without_description_has_none
    refute described_rule(' ').key?('description')
  end

  def test_feature_background_is_the_top_one_not_a_rule_one
    assert_equal({ 'keyword' => 'Background', 'name' => 'signed in' }, ruled['background'])
  end

  def test_feature_without_rules_has_no_rules
    refute report(scenario(URI, 'logs in', STEP, [[0, 'PASSED']])).dig('tree', 0, 'children', 0).key?('rules')
  end

  def test_scenario_has_its_keyword_description_line_and_own_tags
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    gherkin = messages.first['gherkinDocument']['feature']['children'].first['scenario']
    gherkin.merge!('id' => 'sc', 'keyword' => 'Scenario', 'description' => "  As a user\n  ",
                   'location' => { 'line' => 7, 'column' => 3 }, 'tags' => [{ 'name' => '@own' }])
    messages[1]['pickle'].merge!('astNodeIds' => ['sc'], 'tags' => [{ 'name' => '@feature' }, { 'name' => '@own' }])
    node = leaf(report(messages))
    assert_equal ['Scenario', 'As a user', 7, ['@own']], node.values_at('keyword', 'description', 'line', 'own')
  end

  def test_scenario_without_description_has_none
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages.first['gherkinDocument']['feature']['children'].first['scenario'].merge!('id' => 'sc', 'description' => '')
    messages[1]['pickle']['astNodeIds'] = ['sc']
    refute leaf(report(messages)).key?('description')
  end

  def test_step_has_its_line
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    steps = messages.first['gherkinDocument']['feature']['children'].first['scenario']['steps']
    steps[0]['location'] = { 'line' => 8, 'column' => 5 }
    assert_equal 8, leaf(report(messages))['steps'][0]['line']
  end
end

class CukesReportTreeTest < Minitest::Test
  include CukesMessages

  def test_folder_in_folder_nests_the_files
    messages = scenario('features/cli/config/b.feature', 'sets it', STEP, [[0, 'PASSED']]) +
               scenario('features/cli/a.feature', 'runs', STEP, [[0, 'PASSED']])
    cli = report(messages)['tree'].first
    assert_equal ['folder cli'], shape([cli])
    assert_equal ['folder config', 'file Login'], shape(cli['children'])
    assert_equal ['file Login'], shape(cli['children'][0]['children'])
  end

  def test_root_folder_other_than_features_stays
    assert_equal ['folder lib'], shape(report(scenario('lib/a.feature', 'runs', STEP, [[0, 'PASSED']]))['tree'])
  end

  def test_totals_and_seconds_roll_up
    passes = scenario(URI, 'passes', STEP, [[0, 'PASSED']])
    fails = scenario(URI, 'fails', STEP, [[0, 'FAILED', 'boom']])
    waits = scenario(URI, 'waits', STEP, [[0, 'PENDING']])
    started = clock('testRunStarted', 1_798_669_782)
    finished = clock('testRunFinished', 1_798_669_839)
    data = report([started, passes, fails, waits, finished])
    assert_equal ['eli', 'cukes', 3, 1, 1, 1], data.values_at('repo', 'kind', 'total', 'passed', 'failed', 'pending')
    assert_equal ['2026-12-30T22:29:42Z', 57.0], data.values_at('date', 'seconds')
    assert_equal [3, 4.5, 'failed'], data['tree'].first.values_at('count', 'seconds', 'status')
  end

  def test_feature_description_is_on_its_file
    messages = scenario(URI, 'logs in', STEP, [[0, 'PASSED']])
    messages.first['gherkinDocument']['feature']['description'] = "  As a user\n  I log in  "
    assert_equal "As a user\n  I log in", report(messages).dig('tree', 0, 'children', 0)['description']
  end

  def test_feature_without_description_has_none
    refute report(scenario(URI, 'logs in', STEP, [[0, 'PASSED']])).dig('tree', 0, 'children', 0).key?('description')
  end

  def test_no_messages_is_nil
    assert_nil CukesReport.build('<html><body></body></html>', 'eli')
  end

  def test_empty_report_is_an_empty_tree
    data = report([])
    assert_equal [0, [], nil, nil], [data['total'], data['tree'], data['date'], data['seconds']]
  end
end

class CukesReportOutputTest < Minitest::Test
  include CukesMessages

  def test_failed_step_has_its_expected_and_actual_output
    message = "Expected:\nfoo: 1\ngot:\nfoo: 2\n"
    step = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', message]])))['steps'][0]
    assert_equal ['foo: 1', 'foo: 2'], step.values_at('expected', 'actual')
  end

  def test_empty_actual_output_is_an_empty_string
    message = "Expected:\nfoo: 1\ngot:\n"
    step = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', message]])))['steps'][0]
    assert_equal ['foo: 1', ''], step.values_at('expected', 'actual')
  end

  def test_backtrace_is_not_actual_output
    message = "Expected:\nfoo: 1\ngot:\nfoo: 2\n./features/x.rb:3:in `step'\nfeatures/x.feature:7:in `logs in'"
    step = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', message]])))['steps'][0]
    assert_equal ['foo: 1', 'foo: 2'], step.values_at('expected', 'actual')
  end

  def test_backtrace_with_blank_lines_after_is_not_actual_output
    message = "Expected:\nfoo: 1\ngot:\nfoo: 2\nfeatures/x.rb:3:in 'Object#x'\n\n"
    step = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', message]])))['steps'][0]
    assert_equal ['foo: 1', 'foo: 2'], step.values_at('expected', 'actual')
  end

  def test_diff_is_not_actual_output
    message = "Expected:\nfoo: 1\ngot:\nfoo: 2\nDiff:\n-foo: 1\n+foo: 2\n"
    step = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', message]])))['steps'][0]
    assert_equal ['foo: 1', 'foo: 2'], step.values_at('expected', 'actual')
  end

  def test_frame_looking_line_before_the_end_is_actual_output
    message = "Expected:\nfoo: 1\ngot:\nCLAUDE.md:3:in the list\nfoo: 2"
    step = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', message]])))['steps'][0]
    assert_equal ['foo: 1', "CLAUDE.md:3:in the list\nfoo: 2"], step.values_at('expected', 'actual')
  end

  def test_diff_title_without_a_diff_is_actual_output
    message = "Expected:\nfoo: 1\ngot:\nDiff:\nbar"
    step = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', message]])))['steps'][0]
    assert_equal ['foo: 1', "Diff:\nbar"], step.values_at('expected', 'actual')
  end

  def test_two_got_lines_have_no_expected_and_actual
    message = "Expected:\nfoo: 1\ngot:\nfoo: 2\ngot:\nfoo: 3"
    node = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', message]])))
    refute node['steps'][0].key?('expected')
    refute node['steps'][0].key?('actual')
    assert_equal message, node['error']
  end

  def test_output_of_another_form_has_no_expected_and_actual
    message = "expected: [1]\n     got: [2]"
    step = leaf(report(scenario(URI, 'logs in', STEP, [[0, 'FAILED', message]])))['steps'][0]
    refute step.key?('expected')
    refute step.key?('actual')
  end

  def test_output_is_taken_from_the_exception_message
    messages = scenario(URI, 'logs in', STEP, [[0, 'FAILED', "Expected:\nx\ngot:\ny\nClass\n  frame"]])
    finished = messages.flatten.find { |m| m['testStepFinished'] }
    finished['testStepFinished']['testStepResult']['exception'] = { 'message' => "Expected:\nx\ngot:\ny" }
    step = leaf(report(messages))['steps'][0]
    assert_equal %w[x y], step.values_at('expected', 'actual')
  end
end

class CukesReportOutlineTest < Minitest::Test
  include CukesMessages

  def row(id, cells, line = 0)
    { 'id' => id, 'location' => { 'line' => line }, 'cells' => cells.map { |v| { 'value' => v } } }
  end

  def examples
    [
      { 'keyword' => 'Examples', 'name' => 'Tools', 'tableHeader' => row('h0', %w[tool]),
        'tableBody' => [row('r0', %w[Bash])] },
      { 'keyword' => 'Examples', 'tableHeader' => row('h1', %w[tool]), 'tableBody' => [row('r1', %w[Edit])] }
    ]
  end

  def outlined(text = 'a Edit')
    messages = scenario(URI, 'uses Edit', [{ 'text' => 'a Edit' }], [[0, 'PASSED']])
    gherkin = messages.first['gherkinDocument']['feature']['children'].first['scenario']
    gherkin.merge!('id' => 'sc', 'name' => 'uses <tool>', 'examples' => examples)
    gherkin['steps'][0]['text'] = text
    messages[1]['pickle']['astNodeIds'] = %w[sc r1]
    messages
  end

  def node(messages)
    leaf(report(messages))
  end

  def test_outline_scenario_has_its_name_examples_and_row
    expected = [
      { 'keyword' => 'Examples', 'name' => 'Tools', 'rows' => [%w[tool], %w[Bash]] },
      { 'keyword' => 'Examples', 'rows' => [%w[tool], %w[Edit]] }
    ]
    assert_equal ['uses <tool>', %w[Edit], expected], node(outlined).values_at('outline', 'row', 'examples')
  end

  def placed(messages)
    node(messages).values_at('table', 'rowline')
  end

  def same_row_twice
    [
      { 'tableHeader' => row('h0', %w[tool]), 'tableBody' => [row('r0', %w[Edit], 5)] },
      { 'tableHeader' => row('h1', %w[tool]), 'tableBody' => [row('r1', %w[Edit], 9)] }
    ]
  end

  def test_same_row_in_two_tables_has_its_own_table_and_line
    messages = outlined
    messages.first['gherkinDocument']['feature']['children'].first['scenario']['examples'] = same_row_twice
    first = placed(messages)
    messages[1]['pickle']['astNodeIds'] = %w[sc r0]
    assert_equal [[1, 9], [0, 5]], [first, placed(messages)]
  end

  def test_step_text_that_differs_from_the_file_is_raw
    assert_equal({ 'text' => 'a <tool>' }, node(outlined('a <tool>'))['steps'][0]['raw'])
  end

  def with_doc(file, ran)
    messages = outlined
    messages.first['gherkinDocument']['feature']['children'].first['scenario']['steps'][0]['docString'] =
      { 'content' => file }
    messages[1]['pickle']['steps'][0]['argument'] = { 'docString' => { 'content' => ran } }
    messages
  end

  def test_step_doc_that_differs_from_the_file_is_raw
    assert_equal({ 'doc' => 'foo: <tool>' }, node(with_doc('foo: <tool>', 'foo: Edit'))['steps'][0]['raw'])
  end

  def test_step_same_as_the_file_has_no_raw
    refute node(outlined)['steps'][0].key?('raw')
  end

  def test_scenario_without_outline_has_no_outline_keys
    assert_empty node(scenario(URI, 'logs in', STEP, [[0, 'PASSED']])).keys & %w[outline examples row]
  end
end
