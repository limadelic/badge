require 'cgi'

module RepoName
  module_function

  def of(repo) = repo.to_s.split('/').last.to_s

  def title(report, kind) = CGI.escapeHTML([of(report['repo']), kind].reject(&:empty?).join(' '))
end
