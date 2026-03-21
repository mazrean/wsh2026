import {
  CreationOptional,
  DataTypes,
  ForeignKey,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
  Op,
  Sequelize,
  UUIDV4,
} from "sequelize";

import { eventhub } from "@web-speed-hackathon-2026/server/src/eventhub";
import { DirectMessageConversation } from "@web-speed-hackathon-2026/server/src/models/DirectMessageConversation";
import { User } from "@web-speed-hackathon-2026/server/src/models/User";

export class DirectMessage extends Model<
  InferAttributes<DirectMessage>,
  InferCreationAttributes<DirectMessage>
> {
  declare id: CreationOptional<string>;
  declare conversationId: ForeignKey<DirectMessageConversation["id"]>;
  declare senderId: ForeignKey<User["id"]>;
  declare body: string;
  declare isRead: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare sender?: NonAttribute<User>;
  declare conversation?: NonAttribute<DirectMessageConversation>;
}

export function initDirectMessage(sequelize: Sequelize) {
  DirectMessage.init(
    {
      id: {
        allowNull: false,
        defaultValue: UUIDV4,
        primaryKey: true,
        type: DataTypes.UUID,
      },
      body: {
        allowNull: false,
        type: DataTypes.TEXT,
      },
      isRead: {
        allowNull: false,
        defaultValue: false,
        type: DataTypes.BOOLEAN,
      },
      createdAt: {
        allowNull: false,
        type: DataTypes.DATE,
      },
      updatedAt: {
        allowNull: false,
        type: DataTypes.DATE,
      },
    },
    {
      sequelize,
      defaultScope: {
        include: [
          {
            association: "sender",
            include: [{ association: "profileImage" }],
          },
        ],
        order: [["createdAt", "ASC"]],
      },
    },
  );

  DirectMessage.addHook("afterSave", "onDmSaved", async (message) => {
    const data = message.get();

    // Use unscoped to avoid loading all messages via defaultScope
    const conversation = await DirectMessageConversation.unscoped().findByPk(data.conversationId);
    if (conversation == null) {
      return;
    }

    const receiverId =
      conversation.initiatorId === data.senderId
        ? conversation.memberId
        : conversation.initiatorId;

    // Reload with sender association before emitting
    await message.reload({
      include: [{ association: "sender", include: [{ association: "profileImage" }] }],
    });

    eventhub.emit(`dm:conversation/${conversation.id}:message`, message);

    // Compute unread count in background (don't block create())
    void (async () => {
      const receiverConversations = await DirectMessageConversation.unscoped().findAll({
        attributes: ["id"],
        where: {
          [Op.or]: [{ initiatorId: receiverId }, { memberId: receiverId }],
        },
        raw: true,
      });
      const conversationIds = receiverConversations.map((c: { id: string }) => c.id);

      const unreadCount = await DirectMessage.unscoped().count({
        where: {
          conversationId: { [Op.in]: conversationIds },
          senderId: { [Op.ne]: receiverId },
          isRead: false,
        },
      });

      eventhub.emit(`dm:unread/${receiverId}`, { unreadCount });
    })();
  });
}
