require 'cgi'

module RepoName
  module_function

  def of(repo) = repo.to_s.split('/').last.to_s

  def title(report, kind) = CGI.escapeHTML([of(report['repo']), kind].reject(&:empty?).join(' '))

  def link(report)
    repo = of(report['repo'])
    return '' if repo.empty?

    text = CGI.escapeHTML(repo).gsub(%r{[-_/.]}) { |sign| "#{sign}<wbr>" }
    name = %(<span>#{text}</span>)
    css = repo.length > 24 ? 'project long' : 'project'
    return %(<span class="#{css}">#{name}</span>) unless report['source']

    %(<a class="#{css}" href="#{CGI.escapeHTML(report['source'])}">#{name}</a>)
  end
end
