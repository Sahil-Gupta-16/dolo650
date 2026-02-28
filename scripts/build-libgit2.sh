#!/bin/bash
set -e

NDK=~/Android/Sdk/ndk/27.1.12297006
CMAKE=~/Android/Sdk/cmake/3.22.1/bin/cmake
OUTPUT_DIR=~/Projects/42/packages/react-native-libgit2/android/src/main/cpp/libs
INCLUDE_DIR=~/Projects/42/packages/react-native-libgit2/android/src/main/cpp/include

export ANDROID_NDK_ROOT=$NDK
export PATH=$ANDROID_NDK_ROOT/toolchains/llvm/prebuilt/linux-x86_64/bin:$PATH

echo "=========================================="
echo "  Building OpenSSL + libgit2 for Android"
echo "=========================================="

# Clean previous includes
rm -rf $INCLUDE_DIR/*
mkdir -p $INCLUDE_DIR/openssl
mkdir -p $INCLUDE_DIR/libgit2

for ABI in armeabi-v7a arm64-v8a x86 x86_64; do
  mkdir -p $OUTPUT_DIR/$ABI
  # Clean old mbedtls stuff to avoid conflicts
  rm -f $OUTPUT_DIR/$ABI/libmbed*.a
done

SWAB_H="$NDK/toolchains/llvm/prebuilt/linux-x86_64/sysroot/usr/include/linux/swab.h"
if [ ! -f "$SWAB_H.bak" ]; then
  echo "→ Patching swab.h..."
  cp "$SWAB_H" "$SWAB_H.bak"
  sed -i 's/static inline/__attribute__((unused)) static/g' "$SWAB_H"
fi

echo "→ Cloning OpenSSL 3.1.4..."
cd /tmp
rm -rf openssl-build
git clone --depth 1 --branch openssl-3.1.4 https://github.com/openssl/openssl.git openssl-build

for ABI in armeabi-v7a arm64-v8a x86 x86_64; do
  echo "→ Building OpenSSL for $ABI..."
  cd /tmp/openssl-build
  make clean || true
  git reset --hard || true
  git clean -fdx || true

  case $ABI in
    armeabi-v7a) OSSL_TARGET="android-arm" ;;
    arm64-v8a)   OSSL_TARGET="android-arm64" ;;
    x86)         OSSL_TARGET="android-x86" ;;
    x86_64)      OSSL_TARGET="android-x86_64" ;;
  esac

  ./Configure $OSSL_TARGET -D__ANDROID_API__=24 no-shared no-tests no-asm

  make -j$(nproc) build_libs

  cp libcrypto.a $OUTPUT_DIR/$ABI/
  cp libssl.a $OUTPUT_DIR/$ABI/
  
  cp -r include/openssl/* $INCLUDE_DIR/openssl/

  echo "✓ $ABI → OpenSSL"
done

echo "→ Cloning libgit2 v1.8.4..."
cd /tmp
rm -rf libgit2-build
git clone --depth 1 --branch v1.8.4 https://github.com/libgit2/libgit2.git libgit2-build
cd libgit2-build

for ABI in armeabi-v7a arm64-v8a x86 x86_64; do
  echo "→ Building libgit2 for $ABI..."
  rm -rf build-$ABI
  mkdir -p build-$ABI && cd build-$ABI

  $CMAKE .. \
    -DCMAKE_TOOLCHAIN_FILE=$NDK/build/cmake/android.toolchain.cmake \
    -DANDROID_ABI=$ABI \
    -DANDROID_PLATFORM=android-24 \
    -DCMAKE_BUILD_TYPE=Release \
    -DBUILD_SHARED_LIBS=OFF \
    -DBUILD_TESTS=OFF \
    -DBUILD_CLI=OFF \
    -DUSE_SSH=OFF \
    -DUSE_HTTPS=OpenSSL \
    -DOPENSSL_USE_STATIC_LIBS=TRUE \
    -DOPENSSL_INCLUDE_DIR=$INCLUDE_DIR \
    -DOPENSSL_CRYPTO_LIBRARY=$OUTPUT_DIR/$ABI/libcrypto.a \
    -DOPENSSL_SSL_LIBRARY=$OUTPUT_DIR/$ABI/libssl.a \
    -DUSE_THREADS=ON \
    -DREGEX_BACKEND=builtin \
    -DUSE_BUNDLED_ZLIB=ON

  make -j$(nproc)

  cp libgit2.a $OUTPUT_DIR/$ABI/
  echo "✓ $ABI → libgit2"
  cd ..
done

cp -r /tmp/libgit2-build/include/* $INCLUDE_DIR/libgit2/

echo "→ Restoring swab.h..."
cp "$SWAB_H.bak" "$SWAB_H"
rm "$SWAB_H.bak"

echo ""
echo "✓ Done"
ls -lh $OUTPUT_DIR/*/
