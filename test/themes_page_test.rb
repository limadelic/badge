require 'minitest/autorun'
require 'json'
require 'themes/page'

class ThemesPageTest < Minitest::Test
  REPORT = { 'name' => '</script><script>alert(1)</script>' }.freeze
  PAGE = Page.build(REPORT, 'cukes')
  SWITCH = File.read(File.join(__dir__, '..', 'lib', 'themes', 'switch.js'), encoding: 'UTF-8')

  def test_three_themes_are_in_the_page
    %w[matrix classic pro].each do |name|
      assert_includes PAGE, %(<style data-theme="#{name}")
      assert_includes PAGE, %((window.THEMES ??= {}).#{name} = { mount, unmount })
    end
  end

  def test_switch_is_inlined
    assert_includes PAGE, SWITCH
  end

  def test_only_the_default_theme_css_is_active_at_the_start
    styles = PAGE.scan(/<style data-theme="(\w+)" media="([^"]+)"/)
    assert_equal [['matrix', 'all'], ['classic', 'not all'], ['pro', 'not all']], styles
  end

  def test_script_end_tag_in_a_name_does_not_break_the_page
    refute_includes PAGE, '</script><script>alert'
  end

  def test_report_reads_back_equal
    raw = PAGE[%r{window\.REPORT = (.*?);</script>}, 1]
    assert_equal REPORT, JSON.parse(raw.gsub('\x3C', '<'))
  end

  def test_no_outside_url_is_loaded
    refute_match %r{https?://}, PAGE
  end
end
