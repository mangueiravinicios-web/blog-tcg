import {
  BlocksFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  LinkFeature,
  UploadFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import { contentBlocks } from './blocks'

export const richTextEditor = lexicalEditor({
  features: ({ defaultFeatures }) => [
    ...defaultFeatures.filter(
      (f) => !['heading', 'link', 'upload', 'relationship', 'subscript', 'superscript', 'inlineCode', 'checklist', 'indent', 'align'].includes(f.key),
    ),
    HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
    LinkFeature({
      enabledCollections: ['posts', 'pages'],
      fields: ({ defaultFields }) => [
        ...defaultFields,
        {
          name: 'rel',
          label: 'Rel',
          type: 'select',
          hasMany: true,
          options: [
            { label: 'sponsored (afiliado)', value: 'sponsored' },
            { label: 'nofollow', value: 'nofollow' },
          ],
        },
      ],
    }),
    UploadFeature({
      collections: {
        media: {
          fields: [{ name: 'caption', label: 'Legenda', type: 'text' }],
        },
      },
    }),
    HorizontalRuleFeature(),
    BlocksFeature({ blocks: contentBlocks }),
    FixedToolbarFeature(),
    InlineToolbarFeature(),
  ],
})
