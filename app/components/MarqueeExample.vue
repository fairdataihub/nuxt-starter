<script setup lang="ts">
import { Vue3Marquee } from "vue3-marquee";

const colorMode = useColorMode();

const items = [
  { icon: "i-lucide-rocket", label: "Nuxt" },
  { icon: "i-lucide-palette", label: "Nuxt UI" },
  { icon: "i-lucide-database", label: "Prisma" },
  { icon: "i-lucide-shield-check", label: "Auth" },
  { icon: "i-lucide-mail", label: "Email" },
  { icon: "i-lucide-calendar", label: "Day.js" },
];

// Fade the edges into the page background (white / zinc-900).
const gradientColor = computed(() =>
  colorMode.value === "dark" ? [24, 24, 27] : [255, 255, 255],
);
</script>

<template>
  <ClientOnly>
    <Vue3Marquee
      :duration="25"
      :gradient-color="gradientColor"
      clone
      gradient
      gradient-length="15%"
      pause-on-hover
    >
      <div
        v-for="item in items"
        :key="item.label"
        class="border-default mx-3 flex items-center gap-2 rounded-lg border px-4 py-2"
      >
        <UIcon :name="item.icon" class="text-primary size-5" />

        <span class="font-medium">{{ item.label }}</span>
      </div>
    </Vue3Marquee>
  </ClientOnly>
</template>
