require 'minitest/autorun'
require 'specs_report/plain'

class SpecsPlainTest < Minitest::Test
  SOURCE = [
    "describe Login do\n",
    "  it 'logs in' do\n",
    "    expect(user).to eq(1)\n",
    "  end\n",
    "  it_behaves_like 'x'\n",
    "  it('one') { ok }\n",
    "end\n"
  ].join.freeze

  def plain
    SpecsReport::Plain.new(SOURCE)
  end

  def texts(example)
    example['lines'].map { |line| line.map(&:last).join }
  end

  def test_do_block_runs_to_its_end_dedented
    assert_equal ["it 'logs in' do", '  expect(user).to eq(1)', 'end'], texts(plain.example(2))
  end

  def test_code_is_plain_kind
    kinds = plain.example(2)['lines'].flatten(1).map(&:first).uniq
    assert_equal ['plain'], kinds
  end

  def test_one_line_example_is_its_own_line
    assert_equal ["it('one') { ok }"], texts(plain.example(6))
  end

  def test_example_has_no_groups
    assert_equal [], plain.example(2)['groups']
  end

  def test_not_an_example_is_nil
    assert_nil plain.example(1)
  end

  def test_it_prefixed_name_is_an_example
    assert_equal 5, plain.example(5)['line']
  end

  def test_tab_indented_do_block_runs_to_its_end
    source = "describe A do\n\tit 'x' do\n\t\texpect(1)\n\tend\nend\n"
    assert_equal ["it 'x' do", "\texpect(1)", 'end'], texts(SpecsReport::Plain.new(source).example(2))
  end

  def test_multi_line_brace_block_runs_to_its_close
    source = "describe A do\n  it {\n    ok\n  }\nend\n"
    assert_equal ['it {', '  ok', '}'], texts(SpecsReport::Plain.new(source).example(2))
  end

  def test_do_with_comment_runs_to_its_end
    source = "describe A do\n  it 'x' do # why\n    ok\n  end\nend\n"
    assert_equal ["it 'x' do # why", '  ok', 'end'], texts(SpecsReport::Plain.new(source).example(2))
  end

  def test_do_with_params_and_comment_runs_to_its_end
    source = "describe A do\n  it 'x' do |y| # why\n    ok\n  end\nend\n"
    assert_equal ["it 'x' do |y| # why", '  ok', 'end'], texts(SpecsReport::Plain.new(source).example(2))
  end

  def test_interpolated_name_with_comment_runs_to_its_end
    source = "describe A do\n  it 'a \#{b} # c' do\n    ok\n  end\nend\n"
    assert_equal ["it 'a \#{b} # c' do", '  ok', 'end'], texts(SpecsReport::Plain.new(source).example(2))
  end

  def test_do_without_close_is_one_line
    source = "describe A do\n  it 'x' do\n    ok\n"
    assert_equal ["it 'x' do"], texts(SpecsReport::Plain.new(source).example(2))
  end

  def test_brace_without_close_is_one_line
    source = "describe A do\n  it {\n    ok\n"
    assert_equal ['it {'], texts(SpecsReport::Plain.new(source).example(2))
  end
end
