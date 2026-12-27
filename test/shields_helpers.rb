require 'rr'
require 'fetch'

module ShieldsHelpers
  Reply = Struct.new(:code, :body)
  SVG = '<svg role="img" aria-label="cukes: 3/3"><title>cukes: 3/3</title></svg>'.freeze

  def stub_shields(reply = Reply.new('200', SVG))
    stub(Fetch).get { reply }
  end
end
