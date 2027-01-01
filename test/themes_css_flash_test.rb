require 'minitest/autorun'
require_relative 'css_motion'

class ThemesCssFlashTest < Minitest::Test
  ROOT = File.expand_path('..', __dir__)
  FILES = Dir.glob(File.join(ROOT, 'lib', 'themes', '**', '*.css'))

  def test_no_theme_animation_flashes_more_than_three_in_a_second
    problems = FILES.flat_map { |file| problems_in(file) }
    assert_empty problems, problems.join("\n")
  end

  private

  def problems_in(file)
    CssMotion.new(File.read(file)).rows.filter_map { |row| problem(file, row) }
  end

  def problem(file, row)
    where = "#{file.delete_prefix("#{ROOT}/")} #{row.selector} #{row.name}"
    return "#{where}: #{row.error}" if row.error
    return unless CssFlashes.over_limit?(row.flashes)

    format('%<where>s: %<flashes>.1f flashes in one second', where:, flashes: row.flashes)
  end
end
