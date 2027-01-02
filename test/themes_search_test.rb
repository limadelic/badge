require 'minitest/autorun'
require 'themes/page'

class ThemesSearchTest < Minitest::Test
  def test_cukes_search_has_a_label_and_a_placeholder
    page = Page.build({ 'name' => 'search' }, 'cukes')
    assert_includes page, '<input type="search" aria-label="Search scenarios" placeholder="Search">'
  end
end
