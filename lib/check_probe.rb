class Check
  class Probe
    class Miss < StandardError; end

    SVG = 'image/svg+xml'.freeze
    FAILED = /not found|inaccessible|invalid/
    LABEL = /aria-label="([^"]*)"/

    def initialize(http)
      @http = http
    end

    def badge(url, label)
      attempt(url) do
        json = badge_json(url, label)
        shield = @http.call(Remote.shield(url, SecureRandom.hex(4)))
        expect(ok?(shield), shield_status(shield))
        svg = shield.body.to_s
        expect(svg.include?(label), "shield svg lacks #{label}")
        expect(svg.include?(json['message']), "shield svg lacks #{json['message']}")
      end
    end

    def present(url)
      attempt(url) do
        res = @http.call(url)
        expect(ok?(res), status(res))
      end
    end

    def camo(url)
      attempt(url) do
        res = @http.call(url)
        expect(ok?(res), status(res))
        svg_type(res)
        label_ok(res.body.to_s)
      end
    end

    def picture(folder, label)
      json = nil
      reason = attempt("#{folder}badge.json") { json = badge_json("#{folder}badge.json", label) }
      reason || attempt("#{folder}badge.svg") { svg_fits(folder, label, json) }
    end

    private

    def svg_fits(folder, label, json)
      res = @http.call("#{folder}badge.svg?v=#{SecureRandom.hex(4)}")
      expect(ok?(res), status(res))
      svg_type(res)
      svg_says(res.body.to_s, label, json['message'])
      fault = BadgeRule.fault(res.body.to_s, json['labelColor'])
      expect(fault.nil?, fault)
    end

    def svg_says(svg, label, message)
      said = Svg.aria(svg)
      expect(said == "#{label}: #{message}", "aria-label \"#{said}\", not \"#{label}: #{message}\"")
    end

    def svg_type(res)
      expect(res['content-type'].to_s.start_with?(SVG), "content-type #{res['content-type'] || 'missing'}")
    end

    def label_ok(svg)
      label = svg[LABEL, 1].to_s
      expect(!FAILED.match?(label), "aria-label \"#{label}\"")
    end

    def badge_json(url, label)
      res = @http.call(url)
      expect(ok?(res), status(res))
      json = parse(res.body.to_s)
      expect(valid?(json, label), "not a #{label} badge json")
      expect(filled?(json), 'empty badge json')
      json
    end

    def parse(text)
      JSON.parse(text)
    rescue JSON::ParserError
      raise Miss, 'body is not JSON'
    end

    def valid?(json, label)
      json.is_a?(Hash) && json.values_at('schemaVersion', 'label') == [1, label]
    end

    def filled?(json)
      json.values_at('message', 'color').all?(/\S/)
    end

    def expect(cond, reason)
      raise Miss, reason unless cond
    end

    def attempt(url)
      yield
      nil
    rescue Miss => e
      "#{url}: #{e.message}"
    end

    def status(res)
      res ? "HTTP #{res.code}" : 'no response'
    end

    def ok?(res)
      res&.code == '200'
    end

    def shield_status(res)
      return status(res) unless res.nil? || res.code.to_i >= 500

      "shields.io does not answer (#{status(res)}); our badge.json is right"
    end
  end
end
