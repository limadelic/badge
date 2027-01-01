require 'minitest/autorun'
require 'json'
require 'tmpdir'
require 'open3'
require 'coverage_report'

class CoverageReportTest < Minitest::Test
  FIXTURE = File.expand_path('fixtures/coverage.json', __dir__)
  CLI = File.expand_path('../lib/coverage_report.rb', __dir__)
  SHAPES = [
    { 'total' => { 'lines' => { 'total' => 5 } } }.to_json,
    { 'coverage' => { 'lib/a.rb' => [1, 0, nil] } }.to_json,
    '[]',
    'null'
  ].freeze
  BAD_COUNTS = [
    '{"total":{"lines":[]}}',
    '{"coverage":[]}',
    '{"total":{"lines":{"covered":"5","total":3}}}',
    '{"total":{"lines":{"covered":5,"total":3}}}',
    '{"total":{"lines":{"covered":-1,"total":3}}}'
  ].freeze

  def write_json(dir, body)
    path = File.join(dir, 'coverage.json')
    File.write(path, body)
    path
  end

  def totals(covered:, total:)
    { 'total' => { 'lines' => { 'covered' => covered, 'total' => total } } }.to_json
  end

  def lines_of(lines)
    { 'coverage' => { 'lib/a.rb' => { 'lines' => lines } } }.to_json
  end

  def summary_of(body)
    Dir.mktmpdir { |dir| CoverageReport.summary(write_json(dir, body)) }
  end

  def test_fixture
    assert_equal({ 'message' => '99.4%', 'color' => 'brightgreen' }, CoverageReport.summary(FIXTURE))
  end

  def test_percent_is_cut_not_rounded
    assert_equal({ 'message' => '66.6%', 'color' => 'red' }, summary_of(totals(covered: 2, total: 3)))
  end

  def test_every_line_covered_is_full
    assert_equal({ 'message' => '100%', 'color' => 'brightgreen' }, summary_of(totals(covered: 1000, total: 1000)))
  end

  def test_one_line_short_is_not_full
    assert_equal({ 'message' => '99.9%', 'color' => 'brightgreen' }, summary_of(totals(covered: 9999, total: 10_000)))
  end

  def test_ninety_is_green
    assert_equal({ 'message' => '90.0%', 'color' => 'brightgreen' }, summary_of(totals(covered: 90, total: 100)))
  end

  def test_below_ninety_is_red
    assert_equal({ 'message' => '89.9%', 'color' => 'red' }, summary_of(totals(covered: 899, total: 1000)))
  end

  def test_counts_lines_when_no_totals
    assert_equal({ 'message' => '66.6%', 'color' => 'red' }, summary_of(lines_of([1, 0, nil, 'ignored', 2])))
  end

  def test_no_lines_fails
    error = assert_raises(Report::Error) { summary_of(totals(covered: 0, total: 0)) }
    assert_match(/no lines of code/, error.message)
  end

  def test_no_files_fails_even_with_totals
    body = { 'total' => { 'lines' => { 'covered' => 2, 'total' => 2 } }, 'coverage' => {} }.to_json
    error = assert_raises(Report::Error) { summary_of(body) }
    assert_match(/looked at no files/, error.message)
  end

  def test_no_files_exits_one_with_one_line
    Dir.mktmpdir do |dir|
      body = { 'total' => { 'lines' => { 'covered' => 2, 'total' => 2 } }, 'coverage' => {} }.to_json
      out, err, status = Open3.capture3(RbConfig.ruby, CLI, write_json(dir, body))
      assert_equal [1, ''], [status.exitstatus, out]
      assert_match(/\Acoverage: simplecov looked at no files in [^\n]+\. Check the paths simplecov covers\.\n\z/, err)
    end
  end

  def test_bad_json_exits_one_with_one_line
    Dir.mktmpdir do |dir|
      out, err, status = Open3.capture3(RbConfig.ruby, CLI, write_json(dir, 'nope'))
      assert_equal 1, status.exitstatus
      assert_equal '', out
      assert_match(/\Acoverage: bad json: [^\n]+\. Give the json report of simplecov\.\n\z/, err)
    end
  end

  def test_other_shapes_exit_one_with_one_line
    Dir.mktmpdir do |dir|
      SHAPES.each do |body|
        out, err, status = Open3.capture3(RbConfig.ruby, CLI, write_json(dir, body))
        assert_equal [1, ''], [status.exitstatus, out]
        assert_match(/\Acoverage: [^\n]+\n\z/, err)
      end
    end
  end

  def test_bad_counts_exit_one_with_one_line
    Dir.mktmpdir do |dir|
      BAD_COUNTS.each do |body|
        out, err, status = Open3.capture3(RbConfig.ruby, CLI, write_json(dir, body))
        assert_equal [1, ''], [status.exitstatus, out]
        assert_match(/\Acoverage: [^\n]+\n\z/, err)
      end
    end
  end

  def test_no_file_exits_one_with_one_line
    out, err, status = Open3.capture3(RbConfig.ruby, CLI)
    assert_equal 1, status.exitstatus
    assert_equal '', out
    assert_equal "coverage: no file given\n", err
  end
end
