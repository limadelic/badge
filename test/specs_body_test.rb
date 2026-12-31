require 'minitest/autorun'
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

  def setups(group)
    group['setup'].map { |setup| [setup['line'], text(setup['lines'])] }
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
