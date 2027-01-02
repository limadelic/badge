require 'minitest/autorun'
require 'themes/page'

class ThemesPageNameTest < Minitest::Test
  def title(report, kind)
    Page.build(report, kind)[%r{<title>.*?</title>}]
  end

  def test_cukes_title_has_the_repo_name
    assert_equal '<title>dude cukes</title>', title({ 'repo' => 'limadelic/dude', 'kind' => 'cukes' }, 'cukes')
  end

  def test_coverage_title_has_the_repo_name
    assert_equal '<title>dude coverage</title>', title({ 'repo' => 'limadelic/dude', 'kind' => 'coverage' }, 'coverage')
  end

  def test_specs_title_has_the_repo_name
    assert_equal '<title>dude specs</title>', title({ 'repo' => 'limadelic/dude', 'kind' => 'specs' }, 'specs')
  end

  def test_no_repo_title_is_the_kind_alone
    assert_equal '<title>cukes</title>', title({ 'kind' => 'cukes' }, 'cukes')
  end

  def test_repo_name_is_escaped_in_the_title
    assert_equal '<title>&lt;b&gt; specs</title>', title({ 'repo' => 'limadelic/<b>', 'kind' => 'specs' }, 'specs')
  end
end
