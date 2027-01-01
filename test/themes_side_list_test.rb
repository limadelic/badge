require 'minitest/autorun'
require 'json'

class ThemesSideListTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  PARTS = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json'), encoding: 'UTF-8'))
  ROOT = /(?:@media ([^{]+)\{\s*)?:root \{([^}]*)\}/
  CLAMP = /clamp\((\d+)px, calc\((\d+)px \+ \(100vw - (\d+)px\) \* ([\d.]+)\), (\d+)px\)/
  QUERY = /\((min|max)-(width|height): (\d+)px\)/
  LIST = /height: var\(--list-h, max\((\d+)px, calc\(100vh - var\(--bar-h\) - var\(--band-h\) - (\d+)px\)\)\);/
  WIDTHS = [900, 1199, 1200, 1280, 1600, 2560].freeze
  HEIGHTS = [700, 800, 860, 861, 1080, 1440].freeze

  def cukes = File.read(File.join(STAGE, 'matrix', 'cukes.css'), encoding: 'UTF-8')

  def files(theme)
    PARTS['styles'].select { |row| row['kind'] == 'cukes' && row['themes'].include?(theme) }
                   .map { |row| File.join(STAGE, row['file']) }
  end

  def fits?(query, width, height)
    query.scan(QUERY).all? do |kind, axis, px|
      size = axis == 'width' ? width : height
      kind == 'min' ? size >= px.to_i : size <= px.to_i
    end
  end

  def vars(theme, width, height)
    files(theme).each_with_object({}) do |file, found|
      File.read(file, encoding: 'UTF-8').scan(ROOT) do |query, body|
        next unless query.nil? || fits?(query, width, height)

        body.scan(/(--[\w-]+): ([^;]+);/) { |name, value| found[name] = value }
      end
    end
  end

  def band(found, width)
    value = found.fetch('--band-h')
    match = CLAMP.match(value)
    return value.to_f unless match

    low, base, ref, slope, high = match.captures.map(&:to_f)
    (base + ((width - ref) * slope)).clamp(low, high)
  end

  def list(theme, width, height)
    found = vars(theme, width, height)
    bar = found.fetch('--bar-h').to_f
    band = band(found, width)
    floor, pad = cukes.match(LIST).captures.map(&:to_f)
    [bar, band, [floor, height - bar - band - pad].max]
  end

  def check(theme)
    WIDTHS.product(HEIGHTS).each do |width, height|
      bar, band, size = list(theme, width, height)
      assert_operator bar + band + 12 + size, :<=, height, "#{theme} #{width}x#{height} at scroll 0"
      assert_operator bar + 16 + size, :<=, height, "#{theme} #{width}x#{height} when sticky"
    end
  end

  def test_matrix_list_fits_the_window
    check('matrix')
  end

  def test_classic_list_fits_the_window
    check('classic')
  end

  def test_vice_list_fits_the_window
    check('vice')
  end

  def test_list_scrolls_inside_itself
    assert_match(/^\.list \{(.*?)\n\}/m, cukes)
    assert_includes cukes[/^\.list \{(.*?)\n\}/m, 1], 'overflow-y: auto;'
  end

  def test_page_is_as_tall_as_the_full_list
    page = cukes[/^\.page \{(.*?)\n\}/m, 1]
    assert_includes page, 'min-height: calc(100vh - var(--bar-h) + 44px);'
  end

  def test_overscroll_is_held_only_for_a_long_list
    assert_includes cukes[/^\.list\.long \{(.*?)\n\}/m, 1], 'overscroll-behavior: contain;'
    refute_match(/^\.list \{[^}]*overscroll-behavior/m, cukes)
  end

  def test_page_padding_is_what_the_script_holds
    script = File.read(File.join(STAGE, 'matrix', 'cukes.js'), encoding: 'UTF-8')
    top, bottom = script.match(/PAGE_PAD_TOP = (\d+), PAGE_PAD_BOTTOM = (\d+)/).captures
    assert_includes cukes[/^\.page \{(.*?)\n\}/m, 1], "padding: #{top}px 32px #{bottom}px;"
    assert_equal 1, cukes.split('@media (max-width: 899px)').first.scan(/\.page \{[^}]*padding:/).size
    refute_match(/\.page\b/, File.read(File.join(STAGE, 'classic', 'classic.css'), encoding: 'UTF-8'))
  end
end
