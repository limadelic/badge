require 'minitest/autorun'
require 'themes/page'

class ThemesGroundTest < Minitest::Test
  REPORT = { 'failed' => 0, 'passed' => 1 }.freeze

  def test_dark_ground_stands_before_the_first_script
    [Page.build(REPORT, 'cukes'), Page.build(REPORT, 'specs')].each do |page|
      assert_operator page.index('html { background: #050805; }'), :<, page.index('<script>')
    end
  end
end
