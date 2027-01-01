require 'minitest/autorun'
require 'tmpdir'
require 'specs_report/body'

class SpecsBodyTest < Minitest::Test
  ROOT = File.expand_path('fixtures', __dir__)
  FILE = 'body_sample.txt'.freeze

  def body
    SpecsReport::Body.new(ROOT)
  end

  def text(lines)
    lines.map { |line| line.map(&:last).join }.join("\n")
  end

  def test_example_is_its_source_without_indent
    assert_equal "it 'logs in' do\n  expect(user).to be_valid\nend", text(body.example(FILE, 7)['lines'])
  end

  def test_example_keeps_the_kind_of_each_token
    kinds = body.example(FILE, 7)['lines'].first.map(&:first)
    assert_equal %w[block space title title title space key], kinds
  end

  def test_example_knows_its_first_line
    assert_equal 7, body.example(FILE, 7)['line']
  end

  def test_example_has_its_groups_outermost_first
    lines = body.example(FILE, 7)['groups'].map { |group| group['line'] }
    assert_equal [1, 4], lines
  end

  def test_group_has_its_opening_line
    group = body.example(FILE, 7)['groups'].last
    assert_equal "context 'when signed in' do", text(group['lines'])
  end

  def test_group_has_its_setup_with_the_line_of_each
    describe, context = body.example(FILE, 7)['groups']
    assert_equal [[2, 'let(:user) { build(:user) }']], setups(describe)
    assert_equal [[5, 'before { sign_in }']], setups(context)
  end

  def test_each_line_of_a_multi_line_setup_has_its_number
    group = body.example(FILE, 24)['groups'].first
    assert_equal [[20, 'before do'], [21, '  sign_in'], [22, 'end']], setups(group)
  end

  def test_group_has_the_line_of_its_parent
    groups = body.example(FILE, 7)['groups']
    pairs = groups.map { |group| [group['line'], group['parent']] }
    assert_equal [[1, nil], [4, 1]], pairs
  end

  def setups(group)
    group['setup'].map { |line, tokens| [line, text([tokens])] }
  end

  def test_missing_file_is_no_body
    assert_nil body.example('missing.txt', 7)
  end

  def test_line_past_the_end_is_no_body
    assert_nil body.example(FILE, 99)
  end

  def test_line_that_is_no_example_is_no_body
    assert_nil body.example(FILE, 2)
  end

  def test_example_in_shared_examples_is_no_body
    assert_nil body.example(FILE, 13)
  end
end

class SpecsBodyRootTest < Minitest::Test
  SOURCE = "it 'a' do\n  1\nend\n".freeze

  def with_repo
    Dir.mktmpdir do |outer|
      repo = File.join(outer, 'repo')
      Dir.mkdir(repo)
      Dir.mkdir(File.join(outer, 'repo2'))
      File.write(File.join(outer, 'secret_spec.rb'), SOURCE)
      File.write(File.join(outer, 'repo2', 'x_spec.rb'), SOURCE)
      File.write(File.join(repo, 'ok_spec.rb'), SOURCE)
      yield outer, repo
    end
  end

  def test_file_outside_the_root_has_no_body
    with_repo do |_, repo|
      assert_nil SpecsReport::Body.new(repo).example('../secret_spec.rb', 1)
    end
  end

  def test_sibling_that_starts_like_the_root_has_no_body
    with_repo do |_, repo|
      assert_nil SpecsReport::Body.new(repo).example('../repo2/x_spec.rb', 1)
    end
  end

  def test_symlink_to_the_outside_has_no_body
    with_repo do |outer, repo|
      File.symlink(File.join(outer, 'secret_spec.rb'), File.join(repo, 'link_spec.rb'))
      assert_nil SpecsReport::Body.new(repo).example('link_spec.rb', 1)
    end
  end

  def test_file_inside_the_root_has_its_body
    with_repo do |_, repo|
      assert_equal 1, SpecsReport::Body.new(repo).example('ok_spec.rb', 1)['line']
    end
  end

  def test_absolute_path_inside_the_root_has_its_body
    with_repo do |_, repo|
      assert_equal 1, SpecsReport::Body.new(repo).example(File.join(repo, 'ok_spec.rb'), 1)['line']
    end
  end
end

class SpecsBodyLineTest < Minitest::Test
  def test_two_examples_on_one_line_each_get_the_lines_to_the_longest_end
    Dir.mktmpdir do |root|
      File.write(File.join(root, 'two_spec.rb'), "it('a') { 1 }; it('b') do\n  2\nend\n")
      lines = SpecsReport::Body.new(root).example('two_spec.rb', 1)['lines']
      texts = lines.map { |line| line.map(&:last).join }
      assert_equal ["it('a') { 1 }; it('b') do", '  2', 'end'], texts
    end
  end
end
