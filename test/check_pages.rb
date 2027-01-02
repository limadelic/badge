module CheckPages
  PAGE = 'https://limadelic.github.io/badge/main/cukes/cucumber.json'.freeze
  PR_PAGE = 'https://limadelic.github.io/badge/7/cukes/cucumber.json'.freeze
  SPECS = 'https://limadelic.github.io/badge/main/specs/rspec.json'.freeze
  PR_SPECS = 'https://limadelic.github.io/badge/7/specs/rspec.json'.freeze

  def self.html_page
    CheckHelpers::Reply.new('200', '<html></html>', { 'content-type' => 'text/html' })
  end

  def self.page_table = { PAGE => html_page, SPECS => html_page }

  def self.pr_page_table = { PR_PAGE => html_page, PR_SPECS => html_page }
end
