require_relative 'cukes_report'
require_relative 'folders/specs'
require_relative 'specs_report'
require_relative 'themes/page'

module Themed
  module_function

  def add(dir, repo)
    Dir.glob(File.join(dir, '**', '*.html')).filter_map { |page| write(page, repo) }
  end

  def write(page, repo)
    html = File.read(page, encoding: 'UTF-8')
    return unless html.valid_encoding?

    report = CukesReport.build(html, repo) || SpecsReport.build(html, repo, json(html, page))
    return unless report

    File.write(page, Page.build(report, report['kind']))
    page
  end

  def json(html, page)
    Dir.glob(File.join(File.dirname(page), '*.json')).each do |file|
      text = File.read(file, encoding: 'UTF-8')
      return text if Folders::Specs.folders(html, text) || Folders::Specs.errors(text).any?
    end
    nil
  end
end
