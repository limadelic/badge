require 'minitest/autorun'
require 'tmpdir'
require 'fileutils'
require 'open3'

class MakePrismTest < Minitest::Test
  MAKE = File.expand_path('../lib/make.rb', __dir__)
  SPEC = "describe Login do\n  it 'logs in' do\n    expect(user).to eq(\"<b>\")\n  end\nend\n".freeze
  PAGE = <<~HTML.freeze
    <html><body><div class="rspec-report">
    <div id="div_group_1" class="example_group passed">
      <dl style="margin-left: 0px;">
    <dt id="example_group_1" class="passed">Login</dt>
    <dd class="example passed"><span class="passed_spec_name">logs in</span><span class='duration'>0.5s</span></dd>
      </dl>
    </div>
    </div></body></html>
  HTML
  RESULTS = '{"examples":[{"id":"./login_spec.rb[1:1]","description":"logs in","status":"passed",' \
            '"file_path":"./login_spec.rb","line_number":2,"run_time":0.5}],' \
            '"summary":{"example_count":1,"failure_count":0,"pending_count":0,' \
            '"errors_outside_of_examples_count":0,"duration":1.5}}'.freeze

  def test_lint_without_prism_exits_zero
    assert_make_without_prism('lint', 'lint.json' => '{}')
  end

  def test_cukes_without_prism_exits_zero
    assert_make_without_prism('cukes', 'cucumber.json' => '{}', 'report.html' => '<html></html>')
  end

  def test_coverage_without_prism_exits_zero
    assert_make_without_prism('coverage', 'coverage.json' => '{}', 'index.html' => '<html></html>')
  end

  def test_specs_without_prism_shows_the_code_plain
    Dir.mktmpdir do |work|
      File.write(File.join(work, 'login_spec.rb'), SPEC)
      err, status = make_without_prism(work, 'specs', 'page.html' => PAGE, 'results.json' => RESULTS)
      assert status.success?, err
      html = File.read(Dir.glob(File.join(work, 'badge-specs', '**', 'page.html')).first)
      assert_includes html, '["plain","  expect(user).to eq(\"\x3Cb>\")"]'
      refute_includes html, '["string"'
    end
  end

  def assert_make_without_prism(label, files)
    Dir.mktmpdir do |work|
      err, status = make_without_prism(work, label, files)
      assert status.success?, err
    end
  end

  def make_without_prism(work, label, files)
    block = File.join(work, 'block')
    FileUtils.mkdir(block)
    File.write(File.join(block, 'prism.rb'), "raise LoadError, 'prism is blocked'\n")
    files.each { |name, text| File.write(File.join(work, name), text) }
    env = { 'LABEL' => label, 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
            'EVENT_NAME' => 'push', 'REPO' => 'limadelic/badge', 'FILES' => files.keys.join(' ') }
    _out, err, status = Open3.capture3(env, RbConfig.ruby, '-I', block, MAKE, chdir: work)
    [err, status]
  end
end
