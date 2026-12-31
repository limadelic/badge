require 'minitest/autorun'
require 'json'
require 'tmpdir'
require 'make'
require_relative 'shields_helpers'

class ThemedTest < Minitest::Test
  include ShieldsHelpers

  SPEC_PAGE = <<~HTML.freeze
    <html><body><div class="rspec-report">
    <div id="div_group_1" class="example_group passed"><dl style="margin-left: 0px;">
    <dt id="example_group_1" class="passed">login</dt>
    <dd class="example passed"><span class="passed_spec_name">b</span></dd>
    <dd class="example failed"><span class="failed_spec_name">c</span></dd>
    </dl></div>
    </div></body></html>
  HTML

  SPEC_JSON = JSON.generate(
    'examples' => [
      { 'id' => './spec/login_spec.rb[1:1]', 'description' => 'b', 'status' => 'passed', 'run_time' => 0.1 },
      { 'id' => './spec/login_spec.rb[1:2]', 'description' => 'c', 'status' => 'failed', 'run_time' => 0.15 }
    ],
    'summary' => { 'example_count' => 2, 'failure_count' => 1, 'pending_count' => 0, 'duration' => 0.25,
                   'errors_outside_of_examples_count' => 0 }
  )

  LOAD_PAGE = "<html><body><div class=\"rspec-report\"></div></body></html>\n".freeze
  LOAD_JSON = JSON.generate(
    'examples' => [], 'messages' => ["An error occurred while loading spec/x_spec.rb.\n"],
    'summary' => { 'example_count' => 0, 'failure_count' => 0, 'pending_count' => 0, 'duration' => 0.0,
                   'errors_outside_of_examples_count' => 1 }
  )

  def setup
    stub_shields
  end

  def env(extra = {})
    { 'LABEL' => 'cukes', 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'LOGO' => '', 'FILES' => '', 'REPO' => 'limadelic/eli' }.merge(extra)
  end

  def cukes_run(uri, name, status)
    [
      { 'pickle' => { 'id' => "p#{name}", 'uri' => uri, 'name' => name, 'steps' => [] } },
      { 'testCase' => { 'id' => "c#{name}", 'pickleId' => "p#{name}", 'testSteps' => [] } },
      { 'testCaseStarted' => { 'id' => "r#{name}", 'testCaseId' => "c#{name}" } },
      { 'testStepFinished' => { 'testCaseStartedId' => "r#{name}", 'testStepId' => 's',
                                'testStepResult' => { 'status' => status } } }
    ]
  end

  def cukes_page
    uri = 'features/login.feature'
    messages = [{ 'gherkinDocument' => { 'uri' => uri, 'feature' => { 'name' => 'Login' } } },
                cukes_run(uri, 'pass', 'PASSED'), cukes_run(uri, 'fail', 'FAILED')].flatten
    "<html><body><script>window.CUCUMBER_MESSAGES = #{JSON.generate(messages)};</script></body></html>\n"
  end

  def sources(dir, files)
    files.map { |name, text| File.join(dir, name).tap { |path| File.write(path, text) } }.join(' ')
  end

  def make(dir, files)
    Make.run(env('FILES' => files), site: File.join(dir, 'site'))
  end

  def read(out, name)
    File.read(File.join(out['dir'], name))
  end

  def test_cukes_page_becomes_themed_page_with_totals_and_repo
    Dir.mktmpdir do |dir|
      html = read(make(dir, sources(dir, 'cukes.html' => cukes_page)), 'cukes.html')
      assert_includes html, '"kind":"cukes"'
      assert_includes html, '"repo":"eli"'
      assert_includes html, '"total":2'
      assert_includes html, '"failed":1'
    end
  end

  def test_specs_page_becomes_themed_page_with_totals_and_repo
    Dir.mktmpdir do |dir|
      files = sources(dir, 'specs.html' => SPEC_PAGE, 'specs.json' => SPEC_JSON)
      html = read(make(dir, files), 'specs.html')
      assert_includes html, '"kind":"specs"'
      assert_includes html, '"repo":"eli"'
      assert_includes html, '"total":2'
      assert_includes html, '"failed":1'
    end
  end

  def test_load_error_page_shows_it_as_failed
    Dir.mktmpdir do |dir|
      files = sources(dir, 'specs.html' => LOAD_PAGE, 'specs.json' => LOAD_JSON)
      html = read(make(dir, files), 'specs.html')
      assert_includes html, '"total":1'
      assert_includes html, '"failed":1'
      assert_includes html, 'loading spec/x_spec.rb'
    end
  end

  def test_other_html_and_non_utf8_html_stay_the_same
    Dir.mktmpdir do |dir|
      bytes = "<html>\xFF</html>".b
      out = make(dir, sources(dir, 'rubocop.html' => '<html><body>offenses</body></html>', 'bad.html' => bytes))
      assert_equal '<html><body>offenses</body></html>', read(out, 'rubocop.html')
      assert_equal bytes, File.binread(File.join(out['dir'], 'bad.html'))
    end
  end

  def test_second_make_over_the_same_folder_works_again
    Dir.mktmpdir do |dir|
      files = sources(dir, 'cukes.html' => cukes_page)
      first = read(make(dir, files), 'cukes.html')
      second = read(make(dir, files), 'cukes.html')
      assert_equal first, second
      assert_includes second, '"total":2'
    end
  end
end
