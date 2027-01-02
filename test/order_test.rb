require 'minitest/autorun'
require 'order'

class OrderTest < Minitest::Test
  def file(name)
    { 'type' => 'file', 'name' => name }
  end

  def folder(name, *children)
    { 'type' => 'folder', 'name' => name, 'children' => children }
  end

  def names(nodes)
    nodes.map { |n| n['name'] }
  end

  def test_files_follow_the_lines
    tree = [file('c'), file('b'), file('a')]
    assert_equal %w[a b c], names(Order.new(%w[a b c]).sort(tree))
  end

  def test_folder_stands_where_its_first_child_is_named
    tree = [folder('a', file('z')), folder('b', file('q'))]
    assert_equal %w[b a], names(Order.new(['b/q', 'a/z']).sort(tree))
  end

  def test_nested_folder_follows_the_lines
    tree = [folder('a', folder('b', file('x'), file('y')))]
    sorted = Order.new(['a/b/y', 'a/b/x']).sort(tree)
    assert_equal %w[y x], names(sorted[0]['children'][0]['children'])
  end

  def test_unlisted_come_last_in_today_order_and_none_are_lost
    tree = [file('c'), file('a'), file('b')]
    sorted = Order.new(['b']).sort(tree)
    assert_equal %w[b c a], names(sorted)
  end

  def test_unmatched_line_warns_once_and_does_not_raise
    tree = [file('a')]
    _, err = capture_io { assert_equal %w[a], names(Order.new(%w[nope a]).sort(tree)) }
    assert_equal "order: no match for nope\n", err
  end

  def test_scenarios_inside_a_feature_keep_their_order
    scenarios = [{ 'name' => 'zeta' }, { 'name' => 'alpha' }]
    tree = [{ 'type' => 'file', 'name' => 'f', 'children' => scenarios }]
    assert_equal %w[zeta alpha], names(Order.new(['f']).sort(tree)[0]['children'])
  end

  def test_folder_and_file_with_same_name_tie_in_today_order
    tree = [folder('a', file('x')), file('a'), file('b')]
    assert_equal %w[b a a], names(Order.new(%w[b a]).sort(tree))
    assert_equal %w[folder file], types(Order.new(%w[b a]).sort(tree))[1..]
  end

  def types(nodes)
    nodes.map { |n| n['type'] }
  end
end
