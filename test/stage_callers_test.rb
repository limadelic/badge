require 'minitest/autorun'

class StageCallersTest < Minitest::Test
  def test_every_stage_test_js_is_called_by_a_ruby_test
    orphans = Dir[File.join(__dir__, 'stage', '**', '*_test.js')].reject { |js| called?(js) }
    assert_empty(orphans.map { |js| File.basename(js) })
  end

  def called?(path)
    base = File.basename(path, '.js')
    stem = base.delete_suffix('_test')
    callers.any? do |text|
      text.match?(/(?<!\w)#{base}\.js/) || text.match?(/['"]#{base}['"]/) || listed?(text, stem)
    end
  end

  def listed?(text, stem)
    text.match?(/\#\{\w+\}_test\.js/) && text.match?(/%w\[[^\]]*(?<!\w)#{stem}(?!\w)[^\]]*\]/)
  end

  def callers
    Dir[File.join(__dir__, '*.rb')].map { |file| File.read(file) }
  end
end
