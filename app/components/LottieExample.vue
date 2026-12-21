<script setup lang="ts">
// The light build avoids lottie-web's eval() warning; it skips expressions,
// which this animation doesn't use.
import { Vue3Lottie } from "vue3-lottie/light";

import pulse from "~/assets/animations/pulse.json";
</script>

<template>
  <ClientOnly>
    <Vue3Lottie :animation-data="pulse" :height="200" :width="200" />

    <template #fallback>
      <div class="size-[200px]" />
    </template>
  </ClientOnly>
</template>
