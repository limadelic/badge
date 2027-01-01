require 'tmpdir'
require 'fileutils'
require 'origin'

module OriginRepo
  def repo_with(files)
    Dir.mktmpdir do |dir|
      Dir.chdir(dir) do
        commit(files)
        yield Origin.git('rev-parse', 'HEAD').strip
      end
    end
  end

  def commit(files)
    git('init', '-q')
    files.each do |path, body|
      FileUtils.mkdir_p(File.dirname(path))
      File.binwrite(path, body)
    end
    git('add', '-A')
    git('-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'x')
  end

  def git(*)
    system('git', *, out: File::NULL, err: File::NULL)
  end
end
