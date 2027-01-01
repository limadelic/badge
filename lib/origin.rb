require 'open3'

class Origin
  REPO = %r{\A[\w.-]+/[\w.-]+\z}
  SHA = /\A\h{40,64}\z/
  HEADER = /\A\h+ (\w+) (\d+)\z/
  LIMIT = 64 * 1024

  attr_reader :repo, :sha

  def self.of(env)
    repo = env.fetch('REPO', '')
    return unless repo.match?(REPO)

    head = git('rev-parse', 'HEAD')&.strip
    sha = [env['GITHUB_SHA'], env['SHA']].include?(head) ? head : env['SHA']
    new(repo, sha, public: env['PRIVATE'] == 'false') if head && sha.to_s.match?(SHA)
  end

  def self.git(*)
    out, status = Open3.capture2('git', *, err: File::NULL)
    out if status.success?
  rescue SystemCallError
    nil
  end

  def initialize(repo, sha, public: false)
    @repo = repo
    @sha = sha
    @public = public
  end

  def public?
    @public
  end

  def source
    "https://github.com/#{repo}"
  end

  def tracked
    @tracked ||= Set.new(self.class.git('ls-tree', '-r', '-z', '--name-only', 'HEAD').to_s.split("\0"))
  end

  def tracked?(path)
    tracked.include?(path)
  end

  def relative(path)
    rel = path.to_s.delete_prefix("#{Dir.pwd}/").delete_prefix('./')
    rel if tracked?(rel)
  end

  def contents(paths)
    return {} unless public? && paths.any?

    found = blobs(paths.grep_v(/\n/))
    paths.to_h { |path| [path, as_text(found[path])] }
  end

  def blobs(paths)
    out = cat_file(paths)
    pos = 0
    paths.each_with_object({}) do |path, found|
      type, body, pos = entry(out, pos)
      found[path] = body if type == 'blob'
    end
  end

  def entry(out, pos)
    eol = out.index("\n", pos) || out.bytesize
    match = out.byteslice(pos...eol).match(HEADER)
    return [nil, nil, eol + 1] unless match

    start = eol + 1
    size = match[2].to_i
    [match[1], out.byteslice(start, size), start + size + 1]
  end

  def cat_file(paths)
    out, status = Open3.capture2('git', 'cat-file', '--batch', stdin_data: paths.map { |p| "HEAD:#{p}\n" }.join.b,
                                                               binmode: true, err: File::NULL)
    status.success? ? out : ''
  rescue SystemCallError
    ''
  end

  def as_text(bytes)
    return { 'note' => 'missing' } unless bytes

    text = bytes.dup.force_encoding('UTF-8')
    return { 'note' => 'not text' } unless text.valid_encoding? && !text.include?("\0")
    return { 'note' => 'too large' } if bytes.bytesize > LIMIT

    { 'text' => text }
  end
end
