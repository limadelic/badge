require 'minitest/autorun'
require 'themes/page'

class ThemesBarNameTest < Minitest::Test
  SOURCE = 'https://github.com/limadelic/dude'.freeze
  CSS = 'stage/shared/project.css'.freeze

  def header(report, kind = 'cukes')
    Page.build(report, kind)[/<header class="bar">.*?<input/m]
  end

  def test_cukes_bar_holds_the_project_link_then_the_search
    report = { 'repo' => 'limadelic/dude', 'source' => SOURCE, 'kind' => 'cukes' }
    expected = %(<header class="bar"><div class="lead"><a class="project" href="#{SOURCE}"><span>dude</span></a><input)
    assert_equal expected, header(report)
  end

  def test_coverage_bar_holds_the_project_link_then_the_search
    report = { 'repo' => 'limadelic/dude', 'source' => SOURCE, 'kind' => 'coverage' }
    expected = %(<header class="bar"><div class="lead"><a class="project" href="#{SOURCE}"><span>dude</span></a><input)
    assert_equal expected, header(report, 'coverage')
  end

  def test_name_is_plain_text_without_a_source
    report = { 'repo' => 'limadelic/dude', 'kind' => 'cukes' }
    expected = %(<header class="bar"><div class="lead"><span class="project"><span>dude</span></span><input)
    assert_equal expected, header(report)
  end

  def test_no_repo_means_the_lead_holds_only_the_search
    assert_equal '<header class="bar"><div class="lead"><input', header({ 'kind' => 'cukes' })
  end

  def test_name_is_escaped
    report = { 'repo' => 'limadelic/<b>', 'kind' => 'cukes' }
    expected = %(<header class="bar"><div class="lead"><span class="project"><span>&lt;b&gt;</span></span><input)
    assert_equal expected, header(report)
  end

  def test_name_is_the_same_value_as_the_tab_title
    report = { 'repo' => 'limadelic/dude', 'source' => SOURCE, 'kind' => 'cukes' }
    assert_includes Page.build(report, 'cukes'), '<title>dude cukes</title>'
    assert_includes header(report), '><span>dude</span></a>'
  end

  def test_cukes_and_coverage_pages_carry_the_project_rules
    report = { 'repo' => 'limadelic/dude', 'source' => SOURCE, 'kind' => 'coverage' }
    assert_includes Page.build(report, 'coverage'), '.project {'
    assert_includes Page.build(report.merge('kind' => 'cukes'), 'cukes'), '.project {'
  end

  def test_project_is_a_flex_item_as_high_as_the_bar
    css = Page.asset(CSS)
    assert_match(/\.project \{[^}]*flex: 0 1 auto;[^}]*min-width: 0;[^}]*align-self: stretch;/m, css)
    assert_match(/\.project \{[^}]*display: flex;[^}]*align-items: center;/m, css)
    assert_match(/\.project \{[^}]*white-space: normal;[^}]*line-height: 1\.1;/m, css)
  end

  def test_the_name_box_inside_the_project_takes_the_break_and_can_shrink
    assert_match(/\.project > span \{\s*min-width: 0;\s*overflow-wrap: anywhere;/, Page.asset(CSS))
  end

  def test_a_long_name_is_smaller_and_tighter
    assert_match(/\.project\.long \{\s*font-size: 14px;\s*line-height: 1\.2;/, Page.asset(CSS))
  end

  def test_the_lead_box_shrinks_and_the_search_takes_the_flex
    css = Page.asset(CSS)
    assert_match(/\.bar > \.lead \{[^}]*flex: 0 1 auto;[^}]*min-width: 0;/m, css)
    refute_match(/max-width: 360px/, css)
    assert_match(/\.bar > \.lead > \.search \{[^}]*flex: 0 1000 296px;[^}]*min-width: 180px;/m, css)
  end

  def test_the_search_rule_of_the_lead_acts_only_from900
    assert_match(/@media \(min-width: 900px\) \{\s*\.bar > \.lead > \.search \{\s*flex: 0 1000 296px;/, Page.asset(CSS))
  end

  def test_the_search_is_268_from_900_to_1199_and_the_lead_has_no_332_max
    css = Page.asset('stage/shared/calm.css')
    block = /min-width: 900px\) and \(max-width: 1199px\) \{\s*\.bar \{\s*padding: 0 4px 0 32px;\s*\}/
    assert_match(/#{block}\s*\.bar > \.lead > \.search \{\s*flex: 0 1000 268px;/m, css)
    refute_match(/max-width: 332px/, css)
  end

  def test_project_has_no_negative_margin
    refute_match(/margin[^;]*-\d/, Page.asset(CSS))
  end

  def test_the_name_is_hidden_below900
    css = Page.asset(CSS)
    hidden = /\.bar > \.lead \{\s*display: contents;\s*\}\s*\.project \{\s*display: none;/m
    assert_match(/@media \(max-width: 899px\) \{\s*#{hidden}/m, css)
  end

  def test_underline_only_on_hover_and_focus
    css = Page.asset(CSS)
    assert_match(/\.project:hover,\s*\.project:focus-visible \{\s*text-decoration: underline;/m, css)
    assert_match(/\.project \{[^}]*text-decoration: none;/m, css)
  end

  def test_each_look_colours_the_project
    assert_match(/\.project \{\s*color: var\(--bright\);/, Page.asset('stage/matrix/project.css'))
    assert_match(/\.project \{ color: var\(--x-tag-line\); \}/, Page.asset('stage/classic/classic.css'))
    assert_match(/\.project \{ color: var\(--file\); \}/, Page.asset('stage/vice/look.css'))
    assert_match(/--file: #5FF2E6;/, Page.asset('stage/vice/vice.css'))
  end
end
