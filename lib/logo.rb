module Logo
  BEE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#4c1" ' \
        'stroke-width="2" stroke-linecap="round">' \
        '<ellipse cx="12" cy="13" rx="7" ry="5.5"/><path d="M9.5 8v10M14.5 8v10"/>' \
        '<ellipse cx="8.5" cy="4.5" rx="2.5" ry="2"/><ellipse cx="15.5" cy="4.5" rx="2.5" ry="2"/></svg>'.freeze

  LABELS = {
    'specs' => { namedLogo: 'ruby', logoColor: 'brightgreen' },
    'lint' => { logoSvg: "data:image/svg+xml;base64,#{[BEE].pack('m0')}" }
  }.freeze

  module_function

  def of(label)
    LABELS.fetch(label, {})
  end
end
