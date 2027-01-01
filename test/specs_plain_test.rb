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
end
