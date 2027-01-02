require 'minitest/autorun'
require 'json'
require 'tmpdir'
require 'make'
require_relative 'shields_helpers'

class MakeTitleTest < Minitest::Test
  include ShieldsHelpers

  def test_coverage_title_takes_the_repo_name
    svg = '<svg role="img" aria-label="coverage: 50%"><title>coverage: 50%</title></svg>'
    stub(Fetch).get { Reply.new('200', svg) }
    Dir.mktmpdir do |dir|
      site = File.join(dir, 'site')
      Make.run(env(json(dir)), site: site)
      assert_includes File.read(File.join(site, '7', 'coverage', 'index.html')), '<title>dude coverage</title>'
    end
  end

  def json(dir)
    File.join(dir, 'coverage.json').tap do |path|
      File.write(path, JSON.generate('meta' => { 'simplecov_version' => '0.22.0', 'root' => '/work/app' },
                                     'coverage' => { '/work/app/lib/a.rb' => { 'lines' => [1, 0] } }))
    end
  end

  def env(files)
    { 'LABEL' => 'coverage', 'MESSAGE' => '50%', 'COLOR' => 'red', 'BRANCH' => 'main',
      'EVENT_NAME' => 'pull_request', 'PR_NUMBER' => '7', 'LOGO' => '', 'FILES' => files,
      'REPO' => 'limadelic/dude' }
  end
end
