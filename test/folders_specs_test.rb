require 'minitest/autorun'
require 'json'
require 'folders/specs'

class FoldersSpecsTest < Minitest::Test
  def page(*groups)
    groups.map { |id, margin, texts| group(id, margin, texts) }.join
  end

  def group(id, margin, texts)
    head = "<div id=\"div_group_#{id}\" class=\"example_group passed\">\n  <dl style=\"margin-left: #{margin}px;\">\n"
    rows = texts.map do |text|
      "    <dd class=\"example passed\"><span class=\"passed_spec_name\">#{text}</span></dd>\n"
    end
    "#{head}  <dt id=\"example_group_#{id}\" class=\"passed\">group</dt>\n#{rows.join}  </dl>\n</div>\n"
  end

  def example(id, description, status = 'passed')
    { 'id' => id, 'description' => description, 'status' => status, 'file_path' => id.split('[').first }
  end

  def json(*examples, errors: 0)
    summary = { 'example_count' => examples.length, 'errors_outside_of_examples_count' => errors }
    JSON.generate('examples' => examples, 'summary' => summary)
  end

  def folders(html, json)
    Folders::Specs.folders(html, json)
  end

  def test_group_dirs_are_the_dirs_after_spec
    data = folders(page([1, 0, ['colons root']]), json(example('./spec/checks/colons_spec.rb[1:1]', 'colons root')))
    assert_equal({ 'dirs' => %w[checks div_group_1], 'red' => false, 'count' => 1 }, data.fetch('div_group_1'))
  end

  def test_spec_at_root_has_its_group_as_dir
    data = folders(page([1, 0, ['a']]), json(example('./spec/a_spec.rb[1:1]', 'a')))
    assert_equal ['div_group_1'], data.dig('div_group_1', 'dirs')
  end

  def test_nested_groups_count_for_their_top_group
    examples = json(example('./spec/checks/a_spec.rb[1:1]', 'a'), example('./spec/checks/a_spec.rb[1:2]', 'b'),
                    example('./spec/checks/a_spec.rb[1:3]', 'c'))
    data = folders(page([1, 0, ['a']], [2, 15, %w[b c]]), examples)
    assert_equal ['div_group_1'], data.keys
    assert_equal 3, data.dig('div_group_1', 'count')
  end

  def test_failed_example_is_red
    data = folders(page([1, 0, ['a']]), json(example('./spec/checks/a_spec.rb[1:1]', 'a', 'failed')))
    assert data.dig('div_group_1', 'red')
  end

  def test_pending_example_is_red
    pending = example('./spec/checks/a_spec.rb[1:1]', 'a', 'pending').merge('pending_message' => 'later')
    data = folders(page([1, 0, ['a (PENDING: later)']]), json(pending))
    assert_equal({ 'dirs' => %w[checks div_group_1], 'red' => true, 'count' => 1 }, data.fetch('div_group_1'))
  end

  def test_shared_example_takes_dirs_from_its_id
    shared = example('./spec/checks/a_spec.rb[1:1]', 'a').merge('file_path' => './spec/eli/shared_spec.rb')
    data = folders(page([1, 0, ['a']]), json(shared))
    assert_equal %w[checks div_group_1], data.dig('div_group_1', 'dirs')
  end

  def test_same_name_in_two_files_is_two_groups
    examples = json(example('./spec/checks/a_spec.rb[1:1]', 'x'), example('./spec/eli/b_spec.rb[1:1]', 'x'))
    data = folders(page([1, 0, ['x']], [2, 0, ['x']]), examples)
    dirs = [data.dig('div_group_1', 'dirs'), data.dig('div_group_2', 'dirs')]
    assert_equal [%w[checks div_group_1], %w[eli div_group_2]], dirs
  end

  def test_escaped_text_matches_its_description
    html = page([1, 0, ['a &lt; b &quot;c&quot; &#39;d&#39; &amp; e']])
    data = folders(html, json(example('./spec/checks/a_spec.rb[1:1]', "a < b \"c\" 'd' & e")))
    assert_equal 1, data.dig('div_group_1', 'count')
  end

  def test_count_that_differs_is_nil
    examples = json(example('./spec/checks/a_spec.rb[1:1]', 'a'), example('./spec/checks/a_spec.rb[1:2]', 'b'))
    assert_nil folders(page([1, 0, ['a']]), examples)
  end

  def test_description_that_differs_is_nil
    assert_nil folders(page([1, 0, ['a']]), json(example('./spec/checks/a_spec.rb[1:1]', 'b')))
  end

  def test_bad_json_is_nil
    assert_nil folders(page([1, 0, ['a']]), 'nope')
  end

  def test_error_outside_examples_is_nil
    data = json(example('./spec/checks/a_spec.rb[1:1]', 'a'), errors: 1)
    assert_nil folders(page([1, 0, ['a']]), data)
  end
end
