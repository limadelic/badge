require 'minitest/autorun'
require 'themes/page'

class ThemesClassicSceneTest < Minitest::Test
  REPORT = { 'passed' => 1, 'failed' => 0 }.freeze
  SCENE = %w[Scene3 Alley Pins Neon2].freeze
  CLASSIC_CSS = File.read(File.expand_path('../lib/themes/stage/classic/classic.css', __dir__), encoding: 'UTF-8')
  PAGE = Page.cukes(REPORT, %w[classic])

  def test_the_picture_sits_at_the_left_edge_from_900_px
    assert_includes CLASSIC_CSS, 'var(--picture) left top / cover no-repeat fixed'
  end

  def test_phone_veil_is_denser_than_the_desktop_veil
    assert_includes CLASSIC_CSS[/:root \{.*?\n\}/m], '--veil: rgba(11, 7, 16, var(--see));'
    assert_includes CLASSIC_CSS[/@media \(max-width: 599px\) \{.*?\n\}\n/m], '--veil: rgba(11, 7, 16, .88);'
  end

  def test_classic_page_has_no_scene_code
    SCENE.each { |name| refute PAGE.include?(name), name }
  end

  MOTION_RULE = ".calm [role=group] {\n  display: none;\n}".freeze

  def test_classic_hides_the_motion_choice
    assert PAGE.include?(MOTION_RULE), 'classic shows the motion choice'
  end

  def test_matrix_keeps_the_motion_choice
    refute Page.cukes(REPORT, %w[matrix]).include?(MOTION_RULE), 'matrix hides the motion choice'
  end

  BACK = File.join(__dir__, '..', 'lib/themes/stage/classic/back.webp')
  PICTURE = "data:image/webp;base64,#{[File.binread(BACK)].pack('m0')}".freeze

  def test_classic_page_carries_the_picture_as_data
    assert PAGE.include?("url(#{PICTURE})"), 'classic page has no picture'
    assert_equal 1, PAGE.scan('data:image/webp').size
  end

  MATRIX_WALL = File.join(__dir__, '..', 'lib/themes/stage/matrix/wall.webp')
  MATRIX_PICTURE = "data:image/webp;base64,#{[File.binread(MATRIX_WALL)].pack('m0')}".freeze

  def test_matrix_page_carries_its_own_picture
    page = Page.cukes(REPORT, %w[matrix])
    assert page.include?("url(#{MATRIX_PICTURE})"), 'matrix page has no its own picture'
    assert_equal 1, page.scan('data:image/webp').size
  end

  def test_the_picture_is_in_the_page_per_theme
    assert_equal 2, Page.cukes(REPORT, %w[matrix classic]).scan('data:image/webp').size
  end

  def test_classic_has_the_two_layers_and_the_ground
    assert PAGE.include?('--shade: rgba(11, 7, 16, .45);'), 'no dark layer 1'
    assert PAGE.include?('--veil: rgba(11, 7, 16, var(--see));'), 'no dark layer 2'
    assert PAGE.include?('#0B0710'), 'no ground'
  end

  TEXT_OUTSIDE_CARDS = [
    'main > .none',
    'main > .terminal.failures > .title',
    '.rule > .background > .hrow h4',
    '.rule > .background > .step',
    '.verdict'
  ].freeze

  def rule_with?(selector, declaration)
    PAGE.scan(/([^{}]+)\{([^{}]*)\}/).any? do |selectors, body|
      selectors.split(',').map(&:strip).include?(selector) && body.include?(declaration)
    end
  end

  def test_classic_main_has_no_ground
    refute rule_with?('main', 'background'), 'main has a ground'
  end

  def test_each_text_outside_a_card_has_the_veil
    TEXT_OUTSIDE_CARDS.each { |selector| assert rule_with?(selector, 'background: var(--veil)'), selector }
  end
end
