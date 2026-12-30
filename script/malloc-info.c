#define _GNU_SOURCE
#include <malloc.h>
#include <node_api.h>
#include <stdio.h>
#include <stdlib.h>

#ifndef __GLIBC__
#error "malloc_info requires glibc"
#endif

static napi_value read_malloc_info(napi_env env, napi_callback_info info) {
  (void)info;
  char *xml = NULL;
  size_t length = 0;
  FILE *stream = open_memstream(&xml, &length);
  if (stream == NULL) {
    napi_throw_error(env, NULL, "open_memstream failed");
    return NULL;
  }

  int result = malloc_info(0, stream);
  if (fclose(stream) != 0 || result != 0) {
    free(xml);
    napi_throw_error(env, NULL, "malloc_info failed");
    return NULL;
  }

  napi_value value;
  napi_status status = napi_create_string_utf8(env, xml, length, &value);
  free(xml);
  if (status != napi_ok) {
    napi_throw_error(env, NULL, "Cannot read malloc_info XML");
    return NULL;
  }
  return value;
}

NAPI_MODULE_INIT() {
  (void)exports;
  napi_value read;
  if (napi_create_function(env, "mallocInfo", NAPI_AUTO_LENGTH, read_malloc_info,
                           NULL, &read) != napi_ok) {
    napi_throw_error(env, NULL, "Cannot initialize malloc_info");
    return NULL;
  }
  return read;
}
