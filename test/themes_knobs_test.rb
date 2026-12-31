require 'minitest/autorun'
require 'themes/knobs'
require 'themes/page'

class ThemesKnobsTest < Minitest::Test
  CSS = File.read(File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared', 'calm.css'), encoding: 'UTF-8')

  def test_cukes_search_has_a_label_and_a_placeholder
    page = Page.build({ 'name' => 'search' }, 'cukes')
    assert_includes page, '<input type="search" aria-label="Search scenarios" placeholder="Search">'
  end

  def test_motion_folds_into_a_panel_on_phones
    assert_includes Knobs::HTML, '<details class="calm" open>'
    assert_includes Knobs::HTML, '<summary>Motion</summary>'
    assert_includes CSS, '--bar-h: 56px'
    assert_includes CSS, 'position: absolute'
    assert_includes CSS, 'min-height: 44px'
    refute_includes CSS, '176px'
  end
end
