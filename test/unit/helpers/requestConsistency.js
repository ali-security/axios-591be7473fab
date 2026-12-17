import assert from 'assert';
import axios from '../../../index.js';
import buildURL from '../../../lib/helpers/buildURL.js';

function nestedParams(depth) {
  var params = {};
  var value = params;
  for (var i = 0; i < depth; i++) {
    value.next = {};
    value = value.next;
  }
  value.leaf = 'value';
  return params;
}

describe('request input consistency', function () {
  ['request', 'get', 'post', 'postForm'].forEach(function (method) {
    it('rejects deep params through the ' + method + ' promise', function () {
      var request;
      var config = {
        params: nestedParams(150),
        adapter: function (config) {
          buildURL('/resource', config.params, config.paramsSerializer);
          throw new Error('serialization should reject');
        },
      };
      assert.doesNotThrow(function () {
        request =
          method === 'request'
            ? axios.request(config)
            : method === 'get'
              ? axios.get('/resource', config)
              : axios[method]('/resource', {}, config);
      });
      assert.strictEqual(typeof request.then, 'function');
      return assert.rejects(request, function (error) {
        return error.code === 'ERR_FORM_DATA_DEPTH_EXCEEDED' && !(error instanceof RangeError);
      });
    });
  });

  it('retains supported nested params without mutating the caller', function () {
    var params = nestedParams(25);
    return axios.get('/resource', {
      params: params,
      adapter: function (config) {
        assert.notStrictEqual(config.params, params);
        assert.deepStrictEqual(config.params, params);
        return Promise.resolve({ data: 'ok', status: 200, headers: {}, config: config });
      },
    });
  });

  it('rejects circular params with a bounded error', function () {
    var params = {};
    params.next = params;
    return assert.rejects(axios.get('/resource', { params: params }), function (error) {
      return error.code === 'ERR_BAD_OPTION_VALUE';
    });
  });
});
