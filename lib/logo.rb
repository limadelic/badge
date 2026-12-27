module Logo
  GREEN = '23D96C'.freeze

  BEE = [
    "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"##{GREEN}\" ",
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">',
    '<ellipse cx="11" cy="14" rx="6.5" ry="5"/><path d="M8 9.5v9M12 9.5v9M15.5 10.5 18 5.5M18.5 11 21 6.5"/>',
    '<ellipse cx="8" cy="6.5" rx="2.5" ry="2.5"/><ellipse cx="13" cy="6.5" rx="2.5" ry="2.5"/></svg>'
  ].join.freeze

  LABELS = {
    'specs' => { namedLogo: 'ruby', logoColor: GREEN },
    'lint' => { logoSvg: BEE }
  }.freeze

  module_function

  def of(label)
    LABELS.fetch(label, {})
  end
end
