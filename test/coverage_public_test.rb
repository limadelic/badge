require 'minitest/autorun'
require 'json'
require 'tmpdir'
require 'origin'
require 'coverage_page'

class CoveragePublicTest < Minitest::Test
  def test_public_repo_file_text_stays_out
    Dir.mktmpdir do |dir|
      Dir.chdir(dir) do
        commit_file("LONG_SOURCE_#{'x' * 300}\n")
        origin = Origin.new('owner/repo', Origin.git('rev-parse', 'HEAD').strip, public: true)
        report = CoveragePage.build(coverage_json(dir), 'eli', origin).to_json
        refute_includes report, 'LONG_SOURCE'
      end
    end
  end

  def commit_file(body)
    Dir.mkdir('lib')
    File.write('lib/a.rb', body)
    git('init', '-q')
    git('add', '-A')
    git('-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'x')
  end

  def coverage_json(dir)
    path = File.join(dir, 'coverage.json')
    body = { 'meta' => { 'root' => Dir.pwd }, 'coverage' => { "#{Dir.pwd}/lib/a.rb" => { 'lines' => [1, 0] } } }
    File.write(path, body.to_json)
    path
  end

  def git(*)
    system('git', *, out: File::NULL, err: File::NULL)
  end
end
