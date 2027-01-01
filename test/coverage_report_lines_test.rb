require 'minitest/autorun'
require 'coverage_report'

class CoverageReportLinesTest < Minitest::Test
  COMMENTS = File.expand_path('fixtures/coverage_comments.json', __dir__)

  def test_file_without_code_lines_says_no_lines
    error = assert_raises(Report::Error) { CoverageReport.summary(COMMENTS) }
    assert_match(/\Ano lines of code in [^\n]+\. Check the paths simplecov covers\.\z/, error.message)
  end
end
