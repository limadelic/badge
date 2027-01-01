require 'minitest/autorun'
require_relative 'themes_vice_test'

module ViceLook
  LOOK = File.read(File.join(ThemesViceTest::STAGE, 'vice', 'look.css'), encoding: 'UTF-8')
  CUKES = File.read(File.join(ThemesViceTest::STAGE, 'matrix', 'cukes.css'), encoding: 'UTF-8')
  VICE = File.read(File.join(ThemesViceTest::STAGE, 'vice', 'vice.css'), encoding: 'UTF-8')
  LIGHT = '0 0 18px rgba(255, 126, 200, .22)'.freeze
  FAILED_LIGHT = '0 0 18px rgba(255, 107, 74, .35)'.freeze
  FIXED = /#\h{6}\b|rgba\(\d/
  SOLID = /\A(var\(--[\w-]+\)|#\h{6}|transparent|none)\z/

  def rules(css = LOOK) = css.scan(/([^{}]+)\{([^{}]*)\}/).map { |sel, body| [sel.strip, body] }

  def listed(sel) = sel.split(',').map(&:strip)

  def props(selector)
    rules.select { |sel, _| listed(sel).include?(selector) }
         .flat_map { |_, body| body.scan(/([\w-]+)\s*:\s*([^;]+);/) }
         .to_h { |prop, value| [prop, value.strip] }
  end

  SYNTAX = File.read(File.join(ThemesViceTest::STAGE, 'matrix', 'syntax.css'), encoding: 'UTF-8')

  def vars = VICE[/:root \{(.*?)\n\}/m, 1].scan(/^\s*(--[\w-]+): (.+?);$/).to_h

  def chips
    rules(SYNTAX.sub(/:root \{.*?\n\}/m, '')).select { |_, body| body.match?(/background:/) && body.match?(/\scolor:/) }
  end

  def chip_contrast(body, chip)
    ground = resolve(body[/background:\s*([^;]+);/, 1].strip)
    text = props(chip)['color'] || body[/\scolor:\s*([^;]+);/, 1].strip
    contrast(resolve(text), ground)
  end

  def chip_contrasts
    chips.flat_map { |sel, body| listed(sel).map { |chip| chip_contrast(body, chip) } }
  end

  def resolve(value) = value.start_with?('var(') ? vars[value[/--[\w-]+/]] : value

  def linear(channel) = channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055)**2.4

  def luminance(hex)
    rgb = hex.delete('#').scan(/\h\h/).map { |c| linear(c.to_i(16) / 255.0) }
    rgb.zip([0.2126, 0.7152, 0.0722]).sum { |c, w| c * w }
  end

  def contrast(text, ground)
    light, dark = [luminance(text), luminance(ground)].sort.reverse
    (light + 0.05) / (dark + 0.05)
  end

  def channels(value) = value[/\((.*)\)/, 1].split(',').map(&:to_f)

  def blend(alpha, top, bottom) = (alpha * top) + ((1 - alpha) * bottom)

  def hex_of(rgb) = "##{rgb.map { |c| c.round.to_s(16).rjust(2, '0') }.join.upcase}"

  def over(value, ground)
    red, green, blue, alpha = channels(value)
    base = ground.delete('#').scan(/\h\h/).map { |c| c.to_i(16) }
    hex_of([red, green, blue].zip(base).map { |c, b| blend(alpha, c, b) })
  end
end

class ThemesViceLookTest < Minitest::Test
  include ViceLook

  HEADINGS = ['.title h2', '.hrow h4', '.x-title'].freeze
  VEIL = ['main > .none', '.verdict', '.rule > .background > .step', '.list'].freeze

  def test_look_is_a_vice_style_after_calm
    styles = ThemesViceTest::PARTS['styles']
    look = styles.index { |row| row['file'] == 'vice/look.css' }
    calm = styles.index { |row| row['file'] == 'shared/calm.css' }
    assert_equal ['vice'], styles[look]['themes']
    assert_operator look, :>, calm
  end

  def test_card_and_live_cuke_carry_only_the_pink_light
    assert_equal LIGHT, props('.card')['box-shadow']
    assert_equal LIGHT, props('.cuke.live')['box-shadow']
    assert_equal '1px solid var(--edge)', props('.card')['border']
  end

  def test_failed_card_has_fail_edge_and_red_light
    assert_equal 'var(--fail-tube)', props('.card.failed')['--edge']
    assert_equal FAILED_LIGHT, props('.card.failed')['box-shadow']
  end

  def test_no_counting_rule_since_only_matrix_counts
    refute_includes LOOK, '.counting'
  end

  def test_nothing_blinks_runs_or_fades_or_glows_in_text
    assert_equal 'none !important', props('*')['animation']
    assert_equal 'none !important', props('*')['transition']
    assert_equal 'none !important', props('*')['text-shadow']
  end

  def test_grounds_of_bar_title_list_and_output_are_solid
    assert_equal 'var(--ground)', props('html')['background']
    assert_equal 'var(--bar-ground)', props('.bar')['background']
    assert_equal 'var(--title-ground)', props('.feature > .title')['background']
    assert_equal 'var(--veil)', props('.list')['background']
    assert_equal 'var(--x-out-ground)', props('.output')['background']
  end

  def test_body_is_the_gradient_and_fills_the_page
    assert_equal 'linear-gradient(#0E1030, #2A0F3A) fixed', props('body')['background']
    assert_equal '100vh', props('body')['min-height']
  end

  def test_only_the_body_has_a_non_solid_ground
    backgrounds = rules.flat_map do |sel, body|
      body.scan(/background(?:-color)?:\s*([^;]+);/).flatten.map { |value| [sel, value.strip] }
    end
    odd = backgrounds.reject { |sel, value| value.match?(SOLID) || sel == 'body' }
    assert_empty odd
  end

  def test_headings_are_bold_italic_pink_in_the_classic_size
    HEADINGS.each do |sel|
      heading = props(sel)
      assert_equal 'italic', heading['font-style'], sel
      assert_equal 'bold', heading['font-weight'], sel
      assert_equal '.02em', heading['letter-spacing'], sel
      assert_equal 'var(--bright)', heading['color'], sel
      refute_includes heading.keys, 'font-size', sel
    end
  end

  def test_links_commands_and_focus_rings_are_baby_blue
    assert_equal '#89CFF0', props('a')['color']
    assert_equal '#89CFF0', props('.x-cmd')['color']
    assert_equal '#89CFF0', props(':focus-visible')['outline-color']
    assert_equal '#89CFF0', props('.list .head:focus-visible')['outline-color']
  end

  def test_pressed_theme_button_is_pink_with_dark_ink
    pressed = props('.switch button[aria-pressed="true"]')
    assert_equal 'var(--bright)', pressed['background']
    assert_equal 'var(--x-ink)', pressed['color']
    assert_equal 'var(--small)', props('.switch button')['color']
  end

  def test_failed_card_says_failed_in_red_at_its_title_row
    word = props('.card.failed .hrow::after')
    assert_equal '"failed"', word['content']
    assert_equal 'var(--red)', word['color']
  end

  def test_failed_step_has_failground_and_red_text
    assert_equal 'var(--failground)', props('.step.failed::before')['background']
    assert_equal 'var(--red)', props('.step.failed .stepline')['color']
  end

  def test_band_result_is_green_passed_and_red_failed
    assert_equal 'var(--x-verdict)', props('.result')['color']
    assert_equal 'var(--x-verdict)', props('.verdict strong')['color']
    assert_equal 'var(--red)', props('.red .verdict strong')['color']
    assert_equal 'normal', props('.verdict strong')['font-style']
    assert_equal 'var(--x-verdict)', props('.exrow.passed')['color']
  end

  def test_band_numbers_are_html_text_not_css_content
    assert_equal 'visible', props('.result')['visibility']
    assert_equal 'none', props('.result::after')['content']
    assert_equal 'none', props('.result.red::after')['content']
  end

  def test_motion_choice_and_button_are_hidden
    assert_equal 'none', props('.calm [role=group]')['display']
    assert_equal 'none', props('.calm summary')['display']
  end

  def test_result_block_sits_24px_below_the_bar
    assert_match(/\.verdict \{\s*top: 24px;\s*bottom: auto;\s*\}\s*:root \{\s*--band-h: 140px;/, LOOK)
    assert_match(/\.band \{\s*padding-top: 24px;/, LOOK[/@media \(max-width: 599px\) \{.*\z/m])
  end

  def test_selectors_outside_a_card_have_the_veil_ground
    VEIL.each { |sel| assert_equal 'var(--veil)', props(sel)['background'], sel }
  end
end

class ThemesViceLookColourTest < Minitest::Test
  include ViceLook

  HERE_TEXT = %w[--here-name --small --red --norun --name --x-verdict].freeze
  SMALL_GREY = %w[
    --small --soft --gutter-ink --x-tag --x-tag-line --x-step --x-prompt
    --x-note --x-bar --x-fence --x-dnote --card-time --card-where
  ].freeze

  def test_not_word_in_the_output_is_pink_in_vice
    assert_equal '#FF7EC8', vars['--x-state']
  end

  def test_not_word_in_the_output_has_contrast_on_the_grounds
    ThemesViceTest::GROUNDS.each { |ground| assert_operator contrast(vars['--x-state'], ground), :>=, 4.5, ground }
  end

  def test_here_row_ground_and_name_are_variables_of_vice
    refute_includes LOOK, '.item.here'
    assert_equal 'rgba(255, 126, 200, .16)', vars['--here']
    assert_equal '#FF7EC8', vars['--here-name']
  end

  def test_text_on_the_here_row_over_the_veil_has_contrast
    row = over(vars['--here'], vars['--veil'])
    HERE_TEXT.each { |name| assert_operator contrast(vars[name], row), :>=, 4.5, name }
  end

  def test_where_and_source_links_are_baby_blue_on_hover_too
    assert_equal '#89CFF0', props('.where a')['color']
    assert_equal '#89CFF0', props('.where a:hover')['color']
    assert_equal '#89CFF0', props('.src')['color']
    assert_equal '#89CFF0', props('.src:hover')['color']
  end

  def test_tag_and_fixture_focus_rings_are_baby_blue
    assert_equal '#89CFF0', props('button.x-tag:focus-visible')['outline-color']
    assert_equal '#89CFF0', props('.fixture pre:focus-visible')['outline-color']
  end

  def test_every_fixed_colour_of_cukes_has_a_rule_here
    cukes = CUKES.sub(/:root \{.*?\n\}/m, '')
    fixed = rules(cukes).select { |_, body| body.match?(FIXED) }.flat_map { |sel, _| listed(sel) }
    assert_empty fixed - rules.flat_map { |sel, _| listed(sel) } - ['.counting .card.failed']
  end

  def test_look_colours_are_in_the_table
    assert_empty LOOK.scan(/#\h{6}\b|rgba\([^)]*\)|transparent/) - ThemesViceTest::COLOURS
  end

  def test_each_look_text_colour_is_4_5_on_the_grounds
    LOOK.scan(/^\s*color: (.+);/).flatten.uniq.reject { |v| v == 'var(--x-ink)' }.each do |value|
      ThemesViceTest::GROUNDS.each do |ground|
        assert_operator contrast(resolve(value), ground), :>=, 4.5, "#{value} on #{ground}"
      end
    end
  end

  def test_failed_step_text_is_4_5_on_the_failed_ground
    assert_operator contrast(vars['--red'], ThemesViceTest::RED_GROUND), :>=, 4.5
  end

  def test_error_text_of_a_failed_step_is_pale_red
    assert_equal '#FFD9CF', vars['--error']
    assert_operator contrast(vars['--error'], ThemesViceTest::RED_GROUND), :>=, 4.5
  end

  def test_small_grey_text_is_one_colour_and_one_size
    SMALL_GREY.each { |name| assert_equal '#C9C6E6', vars[name], name }
    assert_equal '14px', vars['--small-size']
    assert_match(/@media \(max-width: 899px\) \{\s*:root \{\s*--small-size: 15px;/, LOOK)
  end

  def test_each_chip_with_a_ground_reads_on_its_own_ground
    assert_operator chip_contrasts.min, :>=, 4.5
  end
end

class ThemesViceLookFitTest < Minitest::Test
  include ViceLook

  SMALL_SELECTORS = [
    '.rulehead', '.description', '.stepline .state', '.exlabel', '.sidehead', '.fixture .note', '.none'
  ].freeze

  SIZED_IN = [
    '.where', '.title .folder', '.block .folder', '.item .count', '.head .count',
    '.block > .rulehead .count', '.tags', 'button.x-tag', '.hrow .time', '.exrow .time',
    '.src.quiet', '.fixture .filename', '.ln'
  ].freeze

  SIZED_OUT = ['.meta', '.exrow.head', '.no', '.compare .same', '.scenario > .time'].freeze

  def test_live_cursor_is_not_shown_in_vice
    assert_equal 'none', props('.cuke-cursor')['display']
  end

  def sized = rules.select { |_, body| body.include?('font-size: var(--small-size)') }.flat_map { |sel, _| listed(sel) }

  def test_paths_counts_tags_times_and_line_numbers_are_in_the_small_size_rule
    SIZED_IN.each { |sel| assert_equal 'var(--small-size)', props(sel)['font-size'], sel }
  end

  def test_what_is_15px_at_both_widths_is_not_in_the_small_size_rule
    SIZED_OUT.each { |sel| refute_includes sized, sel }
  end

  def test_feature_and_background_chips_are_ink_on_the_pink_ground
    ['.x-feature > .x-kw', '.x-background > .x-kw'].each do |sel|
      chip = props(sel)
      assert_equal 'italic', chip['font-style'], sel
      assert_equal 'bold', chip['font-weight'], sel
      assert_equal '.02em', chip['letter-spacing'], sel
      assert_equal 'var(--x-ink)', chip['color'], sel
    end
  end

  def test_faded_skipped_and_disabled_text_is_opaque_in_small_ink
    ['.exrow.skipped', '.step.skipped', '.step.after', '.calm button:disabled'].each do |sel|
      assert_equal '1', props(sel)['opacity'], sel
    end
    ['.exrow.skipped', '.step.skipped', '.step.after'].each do |sel|
      assert_equal 'var(--small)', props(sel)['color'], sel
    end
  end

  def test_veils_on_the_open_ground_are_as_wide_as_their_text
    ['main > .none', '.verdict', '.rule > .background > .step'].each do |sel|
      assert_equal 'fit-content', props(sel)['width'], sel
    end
    ['main > .none', '.rule > .background > .hrow h4', '.rule > .background > .step'].each do |sel|
      assert_equal '-6px', props(sel)['margin-inline'], sel
      assert_equal '6px', props(sel)['padding-inline'], sel
    end
    assert_equal 'none', props('.rule > .background > .hrow h4')['flex']
    assert_match(/@media \(max-width: 599px\) \{\s*\.verdict \{\s*padding: 6px;/, LOOK)
  end

  def test_scenario_and_rule_keywords_are_pink_upright_bold
    ['.x-scenario > .x-kw', '.x-rule > .x-kw'].each do |sel|
      keyword = props(sel)
      assert_equal 'var(--bright)', keyword['color'], sel
      assert_equal 'normal', keyword['font-style'], sel
      assert_equal 'bold', keyword['font-weight'], sel
    end
  end

  def test_scenario_and_rule_names_are_white_upright_bold
    ['.x-scenario > .x-title', '.x-rule > .x-title'].each do |sel|
      name = props(sel)
      assert_equal 'var(--name)', name['color'], sel
      assert_equal 'normal', name['font-style'], sel
      assert_equal 'bold', name['font-weight'], sel
    end
  end

  def test_side_list_folders_are_baby_blue_bold_upright
    folder = props('.list .head')
    assert_equal '#89CFF0', folder['color']
    assert_equal 'normal', folder['font-style']
    assert_equal 'bold', folder['font-weight']
  end

  def test_side_list_folder_stays_baby_blue_under_the_mouse
    assert_equal '#89CFF0', props('.list .head:hover')['color']
    assert_equal '#89CFF0', props('.list .head:focus-visible')['color']
  end

  def test_side_list_counts_and_failed_count_are_upright
    assert_equal 'normal', props('.item .count')['font-style']
    assert_equal 'normal', props('.head .count')['font-style']
    assert_equal 'normal', props('.head .mark')['font-style']
  end

  def test_failing_heading_is_bold_italic_like_the_others
    assert_equal 'italic', props('main > .terminal.failures > .title h2')['font-style']
  end

  def test_inactive_theme_buttons_are_bright_in_the_narrow_view
    narrow = LOOK[/@media \(max-width: 599px\) \{.*\z/m]
    assert_match(/\.switch button:not\(\[aria-pressed="true"\]\) \{\s*color: var\(--t4\);/, narrow)
  end

  def test_small_grey_selectors_take_the_small_size
    SMALL_SELECTORS.each { |sel| assert_equal 'var(--small-size)', props(sel)['font-size'], sel }
  end

  def test_bar_buttons_have_6px_left_and_right_below_600px
    narrow = LOOK[/@media \(max-width: 599px\) \{.*\z/m]
    block = /\.switch > button,\n  \.features,\n  \.next \{\n    padding-left: 6px;\n    padding-right: 6px;\n  \}/
    assert_match(block, narrow)
  end
end
