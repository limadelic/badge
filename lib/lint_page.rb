require 'cgi'
require_relative 'repo_name'

module LintPage
  TITLE = %r{<title>.*?</title>}m

  module_function

  def add(dir, repo)
    return if repo.empty?

    Dir.glob(File.join(dir, '**', '*.html')).each { |page| write(page, repo) }
  end

  def write(page, repo)
    html = File.read(page, encoding: 'UTF-8')
    return unless html.valid_encoding?

    File.write(page, linked(titled(html, repo), repo))
  end

  def titled(html, repo)
    title = "<title>#{RepoName.title({ 'repo' => repo }, 'lint')}</title>"
    return html.sub(TITLE) { title } if html.match?(TITLE)

    html.sub(%r{</head>}i) { "#{title}</head>" }
  end

  def linked(html, repo)
    return html if html.include?(anchor(repo))

    html.sub(/<body[^>]*>/i) { |body| body + anchor(repo) }
  end

  def anchor(repo)
    url = CGI.escapeHTML("https://github.com/#{repo}")
    %(<a href="#{url}">#{CGI.escapeHTML(RepoName.of(repo))}</a>)
  end
end
