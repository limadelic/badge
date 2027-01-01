require 'minitest/autorun'
require 'tmpdir'
require 'fileutils'
require 'open3'

class MakePrismTest < Minitest::Test
  MAKE = File.expand_path('../lib/make.rb', __dir__)

  def test_lint_without_prism_exits_zero
    assert_make_without_prism('lint', 'lint.json' => '{}')
  end

  def test_cukes_without_prism_exits_zero
    assert_make_without_prism('cukes', 'cucumber.json' => '{}', 'report.html' => '<html></html>')
  end

  def test_coverage_without_prism_exits_zero
    assert_make_without_prism('coverage', 'coverage.json' => '{}', 'index.html' => '<html></html>')
  end

  def assert_make_without_prism(label, files)
    Dir.mktmpdir do |work|
      block = File.join(work, 'block')
      FileUtils.mkdir(block)
      File.write(File.join(block, 'prism.rb'), "raise LoadError, 'prism is blocked'\n")
      files.each { |name, text| File.write(File.join(work, name), text) }
      env = { 'LABEL' => label, 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
              'EVENT_NAME' => 'push', 'REPO' => 'limadelic/badge', 'FILES' => files.keys.join(' ') }
      _out, err, status = Open3.capture3(env, RbConfig.ruby, '-I', block, MAKE, chdir: work)
      assert status.success?, err
    end
  end
end
