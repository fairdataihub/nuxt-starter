<script setup lang="ts">
import sanitizeHtml from "sanitize-html";
import { parse } from "marked";

const renderedMarkdown = ref("");

const props = defineProps({
  content: {
    default: "",
    type: String,
  },
});

const sanitize = (html: string) => sanitizeHtml(html);

const convertMarkdownToHtml = async (
  markdown: string = "No content provided",
) => {
  return sanitize(await parse(markdown));
};

if (props.content) {
  renderedMarkdown.value = await convertMarkdownToHtml(props.content);
}
</script>

<template>
  <!-- v-html is safe here: renderedMarkdown is sanitized with sanitize-html. -->
  <div
    class="prose-md prose max-w-none pt-2 prose-li:text-base prose-li:marker:text-black"
    v-html="renderedMarkdown"
  />
</template>
